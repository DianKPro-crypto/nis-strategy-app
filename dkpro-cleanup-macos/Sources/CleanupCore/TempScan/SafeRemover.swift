import Foundation
import Darwin

// MARK: - Safe removal of ONE temp candidate
//
// Everything is re-validated from scratch, fd-relative, without ever following a symlink:
//  1. candidate.path must be strictly inside candidate.rootPath ("." / ".." / empty components
//     rejected); the root must be realpath'd, not denylisted, a directory owned by the user;
//  2. each intermediate component is opened with openat(O_NOFOLLOW|O_DIRECTORY) and checked;
//  3. the final entry is fstatat(AT_SYMLINK_NOFOLLOW)'d and must still be the same inode, the same
//     type, owned, flag-free, strictly older than the threshold (fresh mtime/ctime) and not open;
//  4. files → unlinkat(name, 0); directories → bottom-up deletion where each entry is
//     re-validated (ineligible entries are left in place and counted as skipped), then
//     unlinkat(AT_REMOVEDIR) only if the directory became empty.
// The root itself is never removed. Never throws; races end as `.skipped(.changedSinceScan)`.

public struct SafeRemover: TempItemRemoving {
    public let openFiles: OpenFileChecking
    public let clock: ClockProviding
    public let ageThreshold: TimeInterval
    /// Maximum nesting depth handled inside a directory candidate; deeper content is left in place.
    public static let maxDepth = 64

    public init(openFiles: OpenFileChecking, clock: ClockProviding = SystemClock(),
                ageThreshold: TimeInterval = CleanupPolicy.tempAgeThreshold) {
        self.openFiles = openFiles
        self.clock = clock
        self.ageThreshold = ageThreshold
    }

    public func remove(_ candidate: TempItemCandidate) -> ItemOutcome {
        let context = RemovalContext(openFiles: openFiles, now: clock.now(),
                                     threshold: TempEligibility.effectiveThreshold(ageThreshold),
                                     uid: UInt32(getuid()))
        return context.remove(candidate)
    }

    /// Relative components of `path` below `root`, or nil if `path` is not strictly inside `root`
    /// or contains empty / "." / ".." components. Byte-wise comparison (no Unicode folding).
    static func relativeComponents(path: String, root: String) -> [String]? {
        guard root.hasPrefix("/"), root != "/", !root.hasSuffix("/") else { return nil }
        let rootBytes = Array(root.utf8)
        let pathBytes = Array(path.utf8)
        let prefix = rootBytes + [0x2F]
        guard pathBytes.count > prefix.count, pathBytes.starts(with: prefix) else { return nil }
        let relBytes = Array(pathBytes[prefix.count...])
        guard let rel = PosixFS.exactUTF8String(relBytes) else { return nil }
        let components = rel.split(separator: "/", omittingEmptySubsequences: false).map { String($0) }
        guard !components.isEmpty else { return nil }
        for c in components where !PosixFS.isSafeName(c) { return nil }
        return components
    }
}

// MARK: - Implementation

private struct RemovalTally {
    var bytes: Int64 = 0
    var files = 0
    var removedEntries = 0
    var skipped = 0
    var failures: [String] = []

    mutating func merge(_ other: RemovalTally) {
        bytes += other.bytes
        files += other.files
        removedEntries += other.removedEntries
        skipped += other.skipped
        failures.append(contentsOf: other.failures)
    }
}

private struct RemovalContext {
    let openFiles: OpenFileChecking
    let now: Date
    let threshold: TimeInterval
    let uid: UInt32

    private func changed(_ detail: String) -> ItemOutcome {
        .skipped(SkipReason(.changedSinceScan, detail: detail))
    }

    /// Maps an errno from a path-walking call: vanished / replaced → changedSinceScan.
    private func walkFailure(_ e: PosixError, _ what: String) -> ItemOutcome {
        switch e.code {
        case ENOENT, ELOOP, ENOTDIR, EINVAL:
            return changed("\(what): \(e.message)")
        default:
            return .failed(e.message)
        }
    }

    func remove(_ candidate: TempItemCandidate) -> ItemOutcome {
        // 1. Path shape.
        let rootPath = candidate.rootPath
        guard let components = SafeRemover.relativeComponents(path: candidate.path, root: rootPath),
              let leafName = components.last else {
            return .skipped(SkipReason(.outsideAuthorizedRoot, detail: "path is not strictly inside the root"))
        }
        guard PosixFS.bytesEqual(leafName, candidate.name) else { return changed("name does not match path") }

        // 2. Root re-validation.
        guard let realRoot = PosixFS.realPath(rootPath), PosixFS.bytesEqual(realRoot, rootPath) else {
            return .skipped(SkipReason(.rootNotAuthorized, detail: "root is not a resolved path"))
        }
        if TempRootValidation.isDenied(rootPath) {
            return .skipped(SkipReason(.rootNotAuthorized, detail: "protected location"))
        }
        let rootFD: Int32
        switch PosixFS.openDirectoryNoFollow(path: rootPath, rejectAnySymlink: true) {
        case .failure(let e):
            if e.code == ENOENT { return changed("root vanished") }
            return .skipped(SkipReason(.rootNotAuthorized, detail: "open root: \(e.message)"))
        case .success(let fd):
            rootFD = fd
        }
        var openFDs: [Int32] = [rootFD]
        defer { for fd in openFDs { PosixFS.closeFD(fd) } }

        let rootStat: FileStat
        switch PosixFS.statFD(rootFD) {
        case .success(let s) where s.kind == .directory && s.uid == uid:
            rootStat = s
        case .success:
            return .skipped(SkipReason(.rootNotAuthorized, detail: "root is not a directory owned by the user"))
        case .failure(let e):
            return .failed(e.message)
        }

        // 3. Walk intermediate components.
        var parentFD = rootFD
        for component in components.dropLast() {
            switch PosixFS.openDirectoryNoFollow(at: parentFD, name: component) {
            case .failure(let e):
                return walkFailure(e, "intermediate directory")
            case .success(let fd):
                openFDs.append(fd)
                switch PosixFS.statFD(fd) {
                case .success(let s) where s.kind == .directory && s.dev == rootStat.dev && s.uid == uid
                    && !s.hasProtectedFlags:
                    parentFD = fd
                case .success:
                    return changed("intermediate directory changed")
                case .failure(let e):
                    return .failed(e.message)
                }
            }
        }

        // 4. Final entry.
        let st: FileStat
        switch PosixFS.statAt(dirFD: parentFD, name: leafName) {
        case .failure(let e):
            if e.code == ENOENT || e.code == ENOTDIR { return changed("no longer exists") }
            return .failed(e.message)
        case .success(let s):
            st = s
        }
        if st.kind == .symlink { return changed("replaced by a symbolic link") }
        if st.dev == rootStat.dev && st.ino == rootStat.ino {
            return .skipped(SkipReason(.outsideAuthorizedRoot, detail: "refusing to remove the root"))
        }
        if st.dev != candidate.device || st.ino != candidate.inode { return changed("inode changed") }
        let expectedKind: PosixFileKind = candidate.isDirectory ? .directory : .regular
        if st.kind != expectedKind { return changed("type changed to \(st.kind.rawValue)") }
        if let reason = TempEligibility.structuralReason(st, uid: uid, rootDevice: rootStat.dev) {
            return changed(reason.code.rawValue)
        }
        if !TempEligibility.isOldEnough(st, now: now, threshold: threshold) {
            return changed(SkipCode.tooRecent.rawValue)
        }
        if openFiles.isOpen(path: candidate.path) { return changed(SkipCode.openByProcess.rawValue) }

        // 5. Act.
        if expectedKind == .regular {
            switch PosixFS.unlinkFile(at: parentFD, name: leafName) {
            case .success:
                return .deleted(bytes: st.allocatedBytes, files: 1)
            case .failure(let e):
                if e.code == ENOENT { return changed("vanished before deletion") }
                return .failed(e.message)
            }
        }
        return removeDirectoryCandidate(parentFD: parentFD, name: leafName, path: candidate.path, own: st,
                                        rootDevice: rootStat.dev)
    }

    private func removeDirectoryCandidate(parentFD: Int32, name: String, path: String, own st: FileStat,
                                          rootDevice: UInt64) -> ItemOutcome {
        let dirFD: Int32
        switch PosixFS.openDirectoryNoFollow(at: parentFD, name: name) {
        case .failure(let e):
            return walkFailure(e, "directory")
        case .success(let fd):
            dirFD = fd
        }
        switch PosixFS.statFD(dirFD) {
        case .success(let s) where s.kind == .directory && s.dev == st.dev && s.ino == st.ino:
            break
        default:
            PosixFS.closeFD(dirFD)
            return changed("directory changed while opening")
        }

        var tally = RemovalTally()
        removeContents(dirFD: dirFD, path: path, depth: 1, rootDevice: rootDevice, tally: &tally)
        PosixFS.closeFD(dirFD)

        var topRemoved = false
        if tally.skipped == 0 && tally.failures.isEmpty {
            switch removeEmptyDirectoryIfSame(parentFD: parentFD, name: name, expected: st) {
            case .removed:
                topRemoved = true
                tally.bytes += st.allocatedBytes
                tally.removedEntries += 1
            case .leftInPlace:
                tally.skipped += 1
            case .failed(let msg):
                tally.failures.append(msg)
            }
        }

        if topRemoved {
            return .deleted(bytes: tally.bytes, files: tally.files)
        }
        if tally.removedEntries > 0 {
            return .partiallyDeleted(bytes: tally.bytes, files: tally.files,
                                     skipped: tally.skipped + tally.failures.count)
        }
        if let first = tally.failures.first { return .failed(first) }
        return changed("\(tally.skipped) entr\(tally.skipped == 1 ? "y" : "ies") no longer eligible")
    }

    private enum DirRemoval { case removed, leftInPlace, failed(String) }

    /// rmdir via unlinkat(AT_REMOVEDIR) after confirming it is still the same directory.
    private func removeEmptyDirectoryIfSame(parentFD: Int32, name: String, expected: FileStat) -> DirRemoval {
        switch PosixFS.statAt(dirFD: parentFD, name: name) {
        case .success(let s) where s.kind == .directory && s.dev == expected.dev && s.ino == expected.ino:
            break
        default:
            return .leftInPlace
        }
        switch PosixFS.removeEmptyDirectory(at: parentFD, name: name) {
        case .success:
            return .removed
        case .failure(let e):
            switch e.code {
            case ENOTEMPTY, EEXIST, ENOENT, EBUSY: return .leftInPlace
            default: return .failed(e.message)
            }
        }
    }

    /// Bottom-up deletion of the content of an open directory. Every entry is re-validated.
    private func removeContents(dirFD: Int32, path: String, depth: Int, rootDevice: UInt64,
                                tally: inout RemovalTally) {
        if depth > SafeRemover.maxDepth { tally.skipped += 1; return }
        let listing: PosixDirectoryListing
        switch PosixFS.listDirectory(fd: dirFD) {
        case .failure:
            tally.skipped += 1
            return
        case .success(let l):
            listing = l
        }
        tally.skipped += listing.undecodableCount

        for name in listing.names.sorted() {
            let childPath = path + "/" + name
            let st: FileStat
            switch PosixFS.statAt(dirFD: dirFD, name: name) {
            case .failure(let e):
                if e.code != ENOENT { tally.skipped += 1 }
                continue
            case .success(let s):
                st = s
            }
            if TempEligibility.structuralReason(st, uid: uid, rootDevice: rootDevice) != nil
                || !TempEligibility.isOldEnough(st, now: now, threshold: threshold)
                || openFiles.isOpen(path: childPath) {
                tally.skipped += 1   // symlinks, sockets, new, foreign, flagged, open: left in place
                continue
            }
            if st.kind == .regular {
                switch PosixFS.unlinkFile(at: dirFD, name: name) {
                case .success:
                    tally.bytes += st.allocatedBytes
                    tally.files += 1
                    tally.removedEntries += 1
                case .failure(let e):
                    if e.code != ENOENT { tally.failures.append("\(childPath): \(e.message)") }
                }
                continue
            }
            // Directory.
            let subFD: Int32
            switch PosixFS.openDirectoryNoFollow(at: dirFD, name: name) {
            case .failure(let e):
                if e.code != ENOENT { tally.skipped += 1 }
                continue
            case .success(let fd):
                subFD = fd
            }
            var sub = RemovalTally()
            switch PosixFS.statFD(subFD) {
            case .success(let s) where s.kind == .directory && s.dev == st.dev && s.ino == st.ino:
                removeContents(dirFD: subFD, path: childPath, depth: depth + 1, rootDevice: rootDevice, tally: &sub)
            default:
                sub.skipped += 1
            }
            PosixFS.closeFD(subFD)
            let subClean = sub.skipped == 0 && sub.failures.isEmpty
            tally.merge(sub)
            if subClean {
                switch removeEmptyDirectoryIfSame(parentFD: dirFD, name: name, expected: st) {
                case .removed:
                    tally.bytes += st.allocatedBytes
                    tally.removedEntries += 1
                case .leftInPlace:
                    tally.skipped += 1
                case .failed(let msg):
                    tally.failures.append("\(childPath): \(msg)")
                }
            }
        }
    }
}
