import Foundation
import Darwin

// MARK: - Eligibility rules (shared by TempFileScanner and SafeRemover)

enum TempEligibility {
    /// The threshold actually applied: never below the policy (fail-safe against misconfiguration).
    static func effectiveThreshold(_ requested: TimeInterval) -> TimeInterval {
        max(requested, CleanupPolicy.tempAgeThreshold)
    }

    /// Strict rule: now − max(mtime, ctime) > threshold. Exactly `threshold` is NOT old enough.
    /// Written as `effective + threshold < now` so the boundary is exact in floating point.
    static func isOldEnough(effective: Date, now: Date, threshold: TimeInterval) -> Bool {
        effective.addingTimeInterval(threshold) < now
    }

    static func isOldEnough(_ st: FileStat, now: Date, threshold: TimeInterval) -> Bool {
        isOldEnough(effective: st.effectiveDate, now: now, threshold: threshold)
    }

    /// Type / device / owner / flag checks (everything except age and "open").
    static func structuralReason(_ st: FileStat, uid: UInt32, rootDevice: UInt64) -> SkipReason? {
        switch st.kind {
        case .symlink: return SkipReason(.symlink)
        case .regular, .directory: break
        default: return SkipReason(.unsupportedFileType, detail: st.kind.rawValue)
        }
        if st.dev != rootDevice { return SkipReason(.crossesDevice, detail: "dev \(st.dev) != root dev \(rootDevice)") }
        if st.uid != uid { return SkipReason(.notOwnedByUser, detail: "uid \(st.uid)") }
        if st.hasProtectedFlags {
            return SkipReason(.protectedFlag, detail: "flags 0x" + String(st.flags, radix: 16))
        }
        return nil
    }
}

// MARK: - Scanner

/// Read-only scan of the authorized temp roots. Uses fd-relative POSIX calls only, never follows
/// symlinks, never crosses devices. Produces candidates (top-level files, fully eligible
/// directories as ONE candidate, or eligible descendants of partially eligible directories).
public struct TempFileScanner: TempScanning {
    public let rootProvider: TempRootProviding
    public let openFiles: OpenFileChecking
    public let clock: ClockProviding
    public let ageThreshold: TimeInterval
    public let maxDepth: Int
    public let maxEntries: Int

    /// Maximum number of individual skipped items recorded (one "+N more" item is appended beyond).
    public static let maxRecordedSkips = 2000

    public init(rootProvider: TempRootProviding, openFiles: OpenFileChecking, clock: ClockProviding = SystemClock(),
                ageThreshold: TimeInterval = CleanupPolicy.tempAgeThreshold, maxDepth: Int = 64,
                maxEntries: Int = 200_000) {
        self.rootProvider = rootProvider
        self.openFiles = openFiles
        self.clock = clock
        self.ageThreshold = ageThreshold
        self.maxDepth = maxDepth
        self.maxEntries = maxEntries
    }

    public func scan(isCancelled: @Sendable () -> Bool) -> TempScanResult {
        let walker = TempTreeWalker(openFiles: openFiles, now: clock.now(),
                                    threshold: TempEligibility.effectiveThreshold(ageThreshold),
                                    uid: UInt32(getuid()), maxDepth: max(0, maxDepth),
                                    maxEntries: max(0, maxEntries))
        let provided = rootProvider.authorizedRoots()
        for item in provided.rejected { walker.addSkip(item) }

        var scannedRoots: [String] = []
        var candidates: [TempItemCandidate] = []
        var lastRoot = ""
        for rawRoot in provided.roots {
            if isCancelled() { break }
            let root = PosixFS.stripTrailingSlashes(rawRoot)
            lastRoot = root
            if root == "/" || !root.hasPrefix("/") {
                walker.addSkip(SkippedTempItem(path: rawRoot, reason: SkipReason(.rootNotAuthorized, detail: "invalid root")))
                continue
            }
            if let parent = scannedRoots.first(where: { PosixFS.isStrictlyInside(root, root: $0) || PosixFS.bytesEqual(root, $0) }) {
                walker.addSkip(SkippedTempItem(path: root, reason: SkipReason(.rootNotAuthorized,
                                                                              detail: "nested in or equal to \(parent)")))
                continue
            }
            if let found = walker.scanRoot(root, isCancelled: isCancelled) {
                scannedRoots.append(root)
                candidates.append(contentsOf: found)
            }
        }
        return TempScanResult(roots: scannedRoots, candidates: candidates, skipped: walker.finishSkips(lastRoot: lastRoot))
    }
}

// MARK: - Walker (single scan, single thread)

private struct TempLevel {
    var candidates: [TempItemCandidate] = []
    var allEligible = true
    var allocated: Int64 = 0
    var fileCount = 0
    var newestModification = Date.distantPast
    var newestStatusChange = Date.distantPast

    mutating func absorbEligible(_ c: TempItemCandidate) {
        candidates.append(c)
        allocated += c.allocatedBytes
        fileCount += c.fileCount
        if c.modificationDate > newestModification { newestModification = c.modificationDate }
        if c.statusChangeDate > newestStatusChange { newestStatusChange = c.statusChangeDate }
    }

    mutating func absorbPartial(_ other: TempLevel) {
        allEligible = false
        candidates.append(contentsOf: other.candidates)
    }
}

private final class TempTreeWalker {
    let openFiles: OpenFileChecking
    let now: Date
    let threshold: TimeInterval
    let uid: UInt32
    let maxDepth: Int
    let maxEntries: Int

    private var root = ""
    private var rootDevice: UInt64 = 0
    private var entriesSeen = 0
    private var limitReached = false
    private var cancelled = false
    private var skipped: [SkippedTempItem] = []
    private var overflow = 0

    init(openFiles: OpenFileChecking, now: Date, threshold: TimeInterval, uid: UInt32, maxDepth: Int, maxEntries: Int) {
        self.openFiles = openFiles; self.now = now; self.threshold = threshold; self.uid = uid
        self.maxDepth = maxDepth; self.maxEntries = maxEntries
    }

    func addSkip(_ item: SkippedTempItem) {
        if skipped.count < TempFileScanner.maxRecordedSkips { skipped.append(item) } else { overflow += 1 }
    }

    private func skip(_ path: String, _ code: SkipCode, _ detail: String? = nil) {
        addSkip(SkippedTempItem(path: path, reason: SkipReason(code, detail: detail)))
    }

    func finishSkips(lastRoot: String) -> [SkippedTempItem] {
        var result = skipped
        if overflow > 0 {
            result.append(SkippedTempItem(path: lastRoot + "/…",
                                          reason: SkipReason(.directoryHasIneligibleContent, detail: "+\(overflow) more")))
        }
        return result
    }

    private func shouldStop(_ isCancelled: () -> Bool) -> Bool {
        if limitReached || cancelled { return true }
        if isCancelled() { cancelled = true; return true }
        return false
    }

    /// Returns nil if the root could not be opened/validated (recorded as rejected).
    func scanRoot(_ rootPath: String, isCancelled: () -> Bool) -> [TempItemCandidate]? {
        let fd: Int32
        switch PosixFS.openDirectoryNoFollow(path: rootPath, rejectAnySymlink: true) {
        case .failure(let e):
            skip(rootPath, .rootNotAuthorized, "open failed: \(e.message)")
            return nil
        case .success(let opened):
            fd = opened
        }
        defer { PosixFS.closeFD(fd) }
        switch PosixFS.statFD(fd) {
        case .failure(let e):
            skip(rootPath, .rootNotAuthorized, "fstat failed: \(e.message)")
            return nil
        case .success(let st):
            guard st.kind == .directory, st.uid == uid else {
                skip(rootPath, .rootNotAuthorized, "not a directory owned by the current user")
                return nil
            }
            root = rootPath
            rootDevice = st.dev
        }
        let level = walkContents(dirFD: fd, dirPath: rootPath, depth: 0, isCancelled: isCancelled)
        return level.candidates
    }

    /// Evaluates every entry of an open directory.
    private func walkContents(dirFD: Int32, dirPath: String, depth: Int, isCancelled: () -> Bool) -> TempLevel {
        var level = TempLevel()
        let listing: PosixDirectoryListing
        switch PosixFS.listDirectory(fd: dirFD) {
        case .failure(let e):
            level.allEligible = false
            skip(dirPath, .unreadable, "readdir failed: \(e.message)")
            return level
        case .success(let l):
            listing = l
        }
        if listing.undecodableCount > 0 {
            level.allEligible = false
            skip(dirPath, .unreadable, "\(listing.undecodableCount) entries with non-UTF-8 names")
        }

        for name in listing.names.sorted() {
            if shouldStop(isCancelled) { level.allEligible = false; break }
            entriesSeen += 1
            if entriesSeen > maxEntries {
                limitReached = true
                level.allEligible = false
                skip(dirPath, .unreadable, "entry limit (\(maxEntries)) reached; scan stopped")
                break
            }
            let childPath = dirPath + "/" + name
            let st: FileStat
            switch PosixFS.statAt(dirFD: dirFD, name: name) {
            case .failure(let e):
                level.allEligible = false
                skip(childPath, .unreadable, "fstatat failed: \(e.message)")
                continue
            case .success(let s):
                st = s
            }
            if let reason = TempEligibility.structuralReason(st, uid: uid, rootDevice: rootDevice) {
                level.allEligible = false
                addSkip(SkippedTempItem(path: childPath, reason: reason))
                continue
            }
            if st.kind == .regular {
                if !TempEligibility.isOldEnough(st, now: now, threshold: threshold) {
                    level.allEligible = false
                    skip(childPath, .tooRecent)
                    continue
                }
                if openFiles.isOpen(path: childPath) {
                    level.allEligible = false
                    skip(childPath, .openByProcess)
                    continue
                }
                level.absorbEligible(makeCandidate(path: childPath, name: name, isDirectory: false, own: st,
                                                   allocated: st.allocatedBytes, fileCount: 1,
                                                   modification: st.mtime, statusChange: st.ctime))
            } else {
                let outcome = walkDirectory(parentFD: dirFD, name: name, path: childPath, own: st,
                                            depth: depth + 1, isCancelled: isCancelled)
                if let candidate = outcome.candidate {
                    level.absorbEligible(candidate)
                } else {
                    level.absorbPartial(outcome.level)
                }
            }
        }
        return level
    }

    /// Evaluates one directory. Returns a single candidate if the directory itself and everything
    /// below it are eligible; otherwise nil plus the eligible descendants found inside.
    private func walkDirectory(parentFD: Int32, name: String, path: String, own st: FileStat, depth: Int,
                               isCancelled: () -> Bool) -> (candidate: TempItemCandidate?, level: TempLevel) {
        var notEligible = TempLevel()
        notEligible.allEligible = false

        if depth > maxDepth {
            skip(path, .unreadable, "maximum depth (\(maxDepth)) exceeded")
            return (nil, notEligible)
        }
        let fd: Int32
        switch PosixFS.openDirectoryNoFollow(at: parentFD, name: name) {
        case .failure(let e):
            skip(path, .unreadable, "openat failed: \(e.message)")
            return (nil, notEligible)
        case .success(let opened):
            fd = opened
        }
        defer { PosixFS.closeFD(fd) }
        switch PosixFS.statFD(fd) {
        case .success(let s) where s.kind == .directory && s.dev == st.dev && s.ino == st.ino:
            break
        default:
            skip(path, .unreadable, "directory changed while scanning")
            return (nil, notEligible)
        }

        var contents = walkContents(dirFD: fd, dirPath: path, depth: depth, isCancelled: isCancelled)
        let ownOld = TempEligibility.isOldEnough(st, now: now, threshold: threshold)

        if contents.allEligible && ownOld && !openFiles.isOpen(path: path) {
            let modification = max(st.mtime, contents.newestModification)
            let statusChange = max(st.ctime, contents.newestStatusChange)
            let candidate = makeCandidate(path: path, name: name, isDirectory: true, own: st,
                                          allocated: st.allocatedBytes + contents.allocated,
                                          fileCount: contents.fileCount,
                                          modification: modification, statusChange: statusChange)
            return (candidate, contents)
        }
        if !ownOld {
            skip(path, .tooRecent, "directory itself")
        } else if contents.allEligible {
            skip(path, .openByProcess)
        }
        contents.allEligible = false
        return (nil, contents)
    }

    private func makeCandidate(path: String, name: String, isDirectory: Bool, own st: FileStat, allocated: Int64,
                               fileCount: Int, modification: Date, statusChange: Date) -> TempItemCandidate {
        let effective = max(modification, statusChange)
        return TempItemCandidate(path: path, rootPath: root, name: name, isDirectory: isDirectory,
                                 allocatedBytes: allocated, fileCount: fileCount,
                                 modificationDate: modification, statusChangeDate: statusChange,
                                 device: st.dev, inode: st.ino, ageAtScan: now.timeIntervalSince(effective))
    }
}
