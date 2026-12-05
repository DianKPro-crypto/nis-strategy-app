import XCTest
import Foundation
import Darwin
import CleanupCore

// MARK: - Test fakes (prefixed to stay unique in the test module)

struct TempScanTestClock: ClockProviding {
    let date: Date
    func now() -> Date { date }
}

struct TempScanTestOpenChecker: OpenFileChecking {
    let openPaths: Set<String>
    let everything: Bool
    init(openPaths: Set<String> = [], everything: Bool = false) {
        self.openPaths = openPaths; self.everything = everything
    }
    static let never = TempScanTestOpenChecker()
    static let always = TempScanTestOpenChecker(everything: true)
    func isOpen(path: String) -> Bool { everything || openPaths.contains(path) }
}

/// Fixture tree under FileManager.default.temporaryDirectory/<short UUID>/ with an authorized
/// "root" and an "outside" sibling (never authorized). Cleans up flags and sockets on teardown.
final class TempScanTestFixture {
    let base: String
    let root: String
    let outside: String
    private var flaggedPaths: [String] = []
    private var socketFDs: [Int32] = []

    static let day: TimeInterval = 86_400
    static let threshold: TimeInterval = CleanupPolicy.tempAgeThreshold

    init() throws {
        let tmp = FileManager.default.temporaryDirectory.path
        guard let realTmp = PosixFS.realPath(tmp) else {
            throw NSError(domain: "TempScanTestFixture", code: 1, userInfo: [NSLocalizedDescriptionKey: "realpath tmp"])
        }
        // Short name keeps unix-socket paths under the 104-byte sun_path limit.
        let shortID = String(UUID().uuidString.replacingOccurrences(of: "-", with: "").prefix(8))
        base = PosixFS.stripTrailingSlashes(realTmp) + "/dkp-" + shortID
        root = base + "/root"
        outside = base + "/outside"
        try FileManager.default.createDirectory(atPath: root, withIntermediateDirectories: true)
        try FileManager.default.createDirectory(atPath: outside, withIntermediateDirectories: true)
    }

    func tearDown() {
        for fd in socketFDs { _ = close(fd) }
        socketFDs.removeAll()
        for p in flaggedPaths { _ = chflags(p, 0) }
        flaggedPaths.removeAll()
        try? FileManager.default.removeItem(atPath: base)
    }

    @discardableResult
    func file(_ relative: String, in dir: String? = nil, bytes: Int = 4096) throws -> String {
        let path = (dir ?? root) + "/" + relative
        let parent = (path as NSString).deletingLastPathComponent
        try FileManager.default.createDirectory(atPath: parent, withIntermediateDirectories: true)
        let data = Data(repeating: 0x41, count: bytes)
        guard FileManager.default.createFile(atPath: path, contents: data) else {
            throw NSError(domain: "TempScanTestFixture", code: 2, userInfo: [NSLocalizedDescriptionKey: "create \(path)"])
        }
        return path
    }

    @discardableResult
    func dir(_ relative: String, in parent: String? = nil) throws -> String {
        let path = (parent ?? root) + "/" + relative
        try FileManager.default.createDirectory(atPath: path, withIntermediateDirectories: true)
        return path
    }

    @discardableResult
    func symlink(_ relative: String, to destination: String) throws -> String {
        let path = root + "/" + relative
        try FileManager.default.createSymbolicLink(atPath: path, withDestinationPath: destination)
        return path
    }

    func setImmutable(_ path: String) throws {
        guard chflags(path, PosixFS.UF_IMMUTABLE_FLAG) == 0 else {
            throw NSError(domain: "TempScanTestFixture", code: 3, userInfo: [NSLocalizedDescriptionKey: "chflags"])
        }
        flaggedPaths.append(path)
    }

    /// Creates a bound AF_UNIX socket file (kept open until tearDown).
    @discardableResult
    func unixSocket(_ name: String) throws -> String {
        let path = root + "/" + name
        let fd = socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else { throw NSError(domain: "TempScanTestFixture", code: 4) }
        socketFDs.append(fd)
        var addr = sockaddr_un()
        addr.sun_family = sa_family_t(AF_UNIX)
        let pathBytes = Array(path.utf8)
        let capacity = MemoryLayout.size(ofValue: addr.sun_path)
        guard pathBytes.count < capacity else {
            throw NSError(domain: "TempScanTestFixture", code: 5, userInfo: [NSLocalizedDescriptionKey: "socket path too long"])
        }
        withUnsafeMutableBytes(of: &addr.sun_path) { raw in
            for (i, b) in pathBytes.enumerated() { raw[i] = b }
            raw[pathBytes.count] = 0
        }
        let length = socklen_t(MemoryLayout<sockaddr_un>.size)
        addr.sun_len = UInt8(MemoryLayout<sockaddr_un>.size)
        let rc: Int32 = withUnsafePointer(to: &addr) { ptr -> Int32 in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { bind(fd, $0, length) }
        }
        guard rc == 0 else { throw NSError(domain: "TempScanTestFixture", code: 6) }
        return path
    }

    func stat(_ path: String) throws -> FileStat {
        switch PosixFS.statNoFollow(path: path) {
        case .success(let s): return s
        case .failure(let e):
            throw NSError(domain: "TempScanTestFixture", code: Int(e.code), userInfo: [NSLocalizedDescriptionKey: e.message])
        }
    }

    func exists(_ path: String) -> Bool {
        if case .success = PosixFS.statNoFollow(path: path) { return true }
        return false
    }

    /// "Now" far enough in the future that freshly created files are > 7 days old.
    static func futureClock(days: Double = 8) -> TempScanTestClock {
        TempScanTestClock(date: Date().addingTimeInterval(days * day))
    }

    func scanner(clock: ClockProviding, open: OpenFileChecking = TempScanTestOpenChecker.never,
                 maxEntries: Int = 200_000) -> TempFileScanner {
        TempFileScanner(rootProvider: FixedTempRootProvider(roots: [root]), openFiles: open, clock: clock,
                        maxEntries: maxEntries)
    }
}

extension TempScanResult {
    func tempScanCandidate(at path: String) -> TempItemCandidate? { candidates.first { $0.path == path } }
    func tempScanSkip(at path: String) -> SkippedTempItem? { skipped.first { $0.path == path } }
}

// MARK: - Scanner tests

final class TempScanTests: XCTestCase {
    private var fx: TempScanTestFixture!

    override func setUpWithError() throws {
        fx = try TempScanTestFixture()
    }

    override func tearDownWithError() throws {
        fx?.tearDown()
        fx = nil
    }

    private func scan(_ scanner: TempFileScanner) -> TempScanResult {
        scanner.scan(isCancelled: { false })
    }

    func testRootIsReportedResolvedWithoutTrailingSlash() {
        let result = scan(fx.scanner(clock: SystemClock()))
        XCTAssertEqual(result.roots, [fx.root], "skipped: \(result.skipped.map { $0.path + " " + $0.reason.code.rawValue + " " + ($0.reason.detail ?? "") })")
    }

    func testFileNewerThanSevenDaysIsNotEligible() throws {
        let path = try fx.file("recent.log")
        let result = scan(fx.scanner(clock: SystemClock()))
        XCTAssertNil(result.tempScanCandidate(at: path))
        XCTAssertEqual(result.tempScanSkip(at: path)?.reason.code, .tooRecent)
    }

    func testFileOlderThanSevenDaysIsEligible() throws {
        let path = try fx.file("old.log")
        let st = try fx.stat(path)
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock()))
        let c = try XCTUnwrap(result.tempScanCandidate(at: path))
        XCTAssertFalse(c.isDirectory)
        XCTAssertEqual(c.fileCount, 1)
        XCTAssertEqual(c.allocatedBytes, st.allocatedBytes)
        XCTAssertEqual(c.inode, st.ino)
        XCTAssertEqual(c.device, st.dev)
        XCTAssertEqual(c.rootPath, fx.root)
        XCTAssertEqual(c.name, "old.log")
        XCTAssertGreaterThan(c.ageAtScan, TempScanTestFixture.threshold)
    }

    func testExactlySevenDaysIsNotEligibleButOneSecondMoreIs() throws {
        let path = try fx.file("boundary.log")
        let st = try fx.stat(path)
        let effective = max(st.mtime, st.ctime)

        let exact = TempScanTestClock(date: effective.addingTimeInterval(7 * TempScanTestFixture.day))
        let atBoundary = scan(fx.scanner(clock: exact))
        XCTAssertNil(atBoundary.tempScanCandidate(at: path), "exactly 7 days must NOT be eligible")
        XCTAssertEqual(atBoundary.tempScanSkip(at: path)?.reason.code, .tooRecent)

        let plusOne = TempScanTestClock(date: effective.addingTimeInterval(7 * TempScanTestFixture.day + 1))
        XCTAssertNotNil(scan(fx.scanner(clock: plusOne)).tempScanCandidate(at: path), "7 days + 1 s must be eligible")
    }

    func testOldMtimeButRecentCtimeIsNotEligible() throws {
        let path = try fx.file("backdated.log")
        try FileManager.default.setAttributes([.modificationDate: Date().addingTimeInterval(-30 * TempScanTestFixture.day)],
                                              ofItemAtPath: path)
        let st = try fx.stat(path)
        XCTAssertLessThan(st.mtime, Date().addingTimeInterval(-29 * TempScanTestFixture.day))
        let result = scan(fx.scanner(clock: SystemClock()))
        XCTAssertNil(result.tempScanCandidate(at: path))
        XCTAssertEqual(result.tempScanSkip(at: path)?.reason.code, .tooRecent)
    }

    func testSymlinkToOutsideFileIsSkippedAndTargetUntouched() throws {
        let target = try fx.file("victim.txt", in: fx.outside)
        let link = try fx.symlink("link-to-victim", to: target)
        let clock = TempScanTestFixture.futureClock()
        let result = scan(fx.scanner(clock: clock))
        XCTAssertNil(result.tempScanCandidate(at: link))
        XCTAssertEqual(result.tempScanSkip(at: link)?.reason.code, .symlink)
        XCTAssertFalse(result.candidates.contains { $0.path.hasPrefix(fx.outside) })

        // Removing everything that was proposed, plus a forged candidate for the link, never
        // touches the target.
        let remover = SafeRemover(openFiles: TempScanTestOpenChecker.never, clock: clock)
        for c in result.candidates { _ = remover.remove(c) }
        let linkStat = try fx.stat(link)
        let forged = TempItemCandidate(path: link, rootPath: fx.root, name: "link-to-victim", isDirectory: false,
                                       allocatedBytes: 0, fileCount: 1, modificationDate: linkStat.mtime,
                                       statusChangeDate: linkStat.ctime, device: linkStat.dev, inode: linkStat.ino,
                                       ageAtScan: 9 * TempScanTestFixture.day)
        let outcome = remover.remove(forged)
        if case .skipped = outcome {} else { XCTFail("expected skipped, got \(outcome)") }
        XCTAssertTrue(fx.exists(target))
        XCTAssertTrue(fx.exists(link))
        XCTAssertEqual(try Data(contentsOf: URL(fileURLWithPath: target)).count, 4096)
    }

    func testSymlinkedDirectoryIsNotTraversed() throws {
        let outsideDir = try fx.dir("data", in: fx.outside)
        try fx.file("inner.bin", in: outsideDir)
        let link = try fx.symlink("linked-dir", to: outsideDir)
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock()))
        XCTAssertEqual(result.tempScanSkip(at: link)?.reason.code, .symlink)
        XCTAssertFalse(result.candidates.contains { $0.path.hasPrefix(link) })
        XCTAssertFalse(result.skipped.contains { $0.path.hasPrefix(link + "/") })
    }

    func testPartiallyEligibleDirectoryListsOnlyEligibleChildren() throws {
        let mixed = try fx.dir("mixed")
        let a = try fx.file("a.txt", in: mixed)
        let b = try fx.file("b.txt", in: mixed)
        let sub = try fx.dir("sub", in: mixed)
        try fx.file("c.txt", in: sub)
        try fx.file("d.txt", in: sub)
        let open = TempScanTestOpenChecker(openPaths: [b])
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock(), open: open))

        XCTAssertNil(result.tempScanCandidate(at: mixed), "a directory with ineligible content is not one candidate")
        XCTAssertNotNil(result.tempScanCandidate(at: a))
        XCTAssertNil(result.tempScanCandidate(at: b))
        XCTAssertEqual(result.tempScanSkip(at: b)?.reason.code, .openByProcess)
        let subCandidate = try XCTUnwrap(result.tempScanCandidate(at: sub), "fully eligible subdirectory is one candidate")
        XCTAssertTrue(subCandidate.isDirectory)
        XCTAssertEqual(subCandidate.fileCount, 2)
        XCTAssertFalse(result.candidates.contains { $0.path.hasPrefix(sub + "/") })
        XCTAssertEqual(Set(result.candidates.map(\.path)), [a, sub])
    }

    func testFullyEligibleDirectoryIsSingleCandidate() throws {
        let bundle = try fx.dir("bundle")
        let f1 = try fx.file("one.tmp", in: bundle, bytes: 10_000)
        let f2 = try fx.file("two.tmp", in: bundle, bytes: 1)
        let nested = try fx.dir("nested", in: bundle)
        let f3 = try fx.file("three.tmp", in: nested, bytes: 70_000)
        var expectedBytes: Int64 = 0
        for p in [bundle, f1, f2, nested, f3] { expectedBytes += try fx.stat(p).allocatedBytes }

        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock()))
        XCTAssertEqual(result.candidates.count, 1)
        let c = try XCTUnwrap(result.tempScanCandidate(at: bundle))
        XCTAssertTrue(c.isDirectory)
        XCTAssertEqual(c.fileCount, 3)
        XCTAssertEqual(c.allocatedBytes, expectedBytes)
        XCTAssertEqual(c.inode, try fx.stat(bundle).ino)
    }

    func testImmutableFileIsSkipped() throws {
        let path = try fx.file("locked.bin")
        try fx.setImmutable(path)
        let clock = TempScanTestFixture.futureClock()
        let result = scan(fx.scanner(clock: clock))
        XCTAssertNil(result.tempScanCandidate(at: path))
        XCTAssertEqual(result.tempScanSkip(at: path)?.reason.code, .protectedFlag)
    }

    func testUnixSocketIsSkipped() throws {
        let path = try fx.unixSocket("s")
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock()))
        XCTAssertNil(result.tempScanCandidate(at: path))
        XCTAssertEqual(result.tempScanSkip(at: path)?.reason.code, .unsupportedFileType)
    }

    func testOpenFileIsSkipped() throws {
        let path = try fx.file("in-use.db")
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock(),
                                     open: TempScanTestOpenChecker(openPaths: [path])))
        XCTAssertNil(result.tempScanCandidate(at: path))
        XCTAssertEqual(result.tempScanSkip(at: path)?.reason.code, .openByProcess)
    }

    func testDirectoryContainingSymlinkIsNotOneCandidate() throws {
        let target = try fx.file("t.txt", in: fx.outside)
        let d = try fx.dir("withlink")
        let keep = try fx.file("keep.txt", in: d)
        try FileManager.default.createSymbolicLink(atPath: d + "/l", withDestinationPath: target)
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock()))
        XCTAssertNil(result.tempScanCandidate(at: d))
        XCTAssertNotNil(result.tempScanCandidate(at: keep))
        XCTAssertEqual(result.tempScanSkip(at: d + "/l")?.reason.code, .symlink)
    }

    func testCancellationStopsScan() throws {
        try fx.file("x.tmp")
        let result = fx.scanner(clock: TempScanTestFixture.futureClock()).scan(isCancelled: { true })
        XCTAssertTrue(result.candidates.isEmpty)
    }

    func testEntryLimitIsFailSafe() throws {
        let d = try fx.dir("many")
        for i in 0..<5 { try fx.file("f\(i)", in: d) }
        let result = scan(fx.scanner(clock: TempScanTestFixture.futureClock(), maxEntries: 3))
        XCTAssertNil(result.tempScanCandidate(at: d))
        XCTAssertTrue(result.skipped.contains { $0.reason.code == .unreadable })
    }

    // MARK: Root providers

    func testFixedRootProviderAcceptsFixtureRootAndNormalizes() {
        let r = FixedTempRootProvider(roots: [fx.root + "/", fx.root]).authorizedRoots()
        XCTAssertEqual(r.roots, [fx.root])
        XCTAssertTrue(r.rejected.isEmpty)
    }

    func testFixedRootProviderRejectsHomeDocumentsAndSymlinkedRoot() throws {
        let home = FileManager.default.homeDirectoryForCurrentUser.path
        let link = try fx.symlink("root-link", to: fx.outside)
        let candidates = [home, home + "/Documents", home + "/Desktop", home + "/Library", link, "/",
                          "/private/var", "/Users", fx.outside + "/missing"]
        let r = FixedTempRootProvider(roots: candidates).authorizedRoots()
        XCTAssertTrue(r.roots.isEmpty, "unexpectedly accepted: \(r.roots)")
        XCTAssertEqual(r.rejected.count, candidates.count)
        XCTAssertTrue(r.rejected.allSatisfy { $0.reason.code == .rootNotAuthorized })
        XCTAssertTrue(fx.exists(fx.outside))
    }

    func testUserTempRootProviderReturnsOnlyPrivateVarFolders() {
        let r = UserTempRootProvider().authorizedRoots()
        XCTAssertLessThanOrEqual(r.roots.count, 1)
        for root in r.roots {
            XCTAssertTrue(root.hasPrefix("/private/var/folders/"))
            XCTAssertFalse(root.hasSuffix("/"))
        }
        XCTAssertTrue(r.rejected.allSatisfy { $0.reason.code == .rootNotAuthorized })
    }

    // MARK: Open-file index

    func testOpenFileIndexUnknownModeIsAlwaysOpen() {
        let index = OpenFileIndex.unknown(reason: "test")
        XCTAssertFalse(index.isReliable)
        XCTAssertTrue(index.isOpen(path: fx.root + "/anything"))
    }

    func testOpenFileIndexAncestorRule() {
        let index = OpenFileIndex(openPaths: [fx.root + "/dir/sub/file.txt"], isReliable: true)
        XCTAssertTrue(index.isOpen(path: fx.root + "/dir/sub/file.txt"))
        XCTAssertTrue(index.isOpen(path: fx.root + "/dir/sub"))
        XCTAssertTrue(index.isOpen(path: fx.root + "/dir/"))
        XCTAssertFalse(index.isOpen(path: fx.root + "/dir/sub/file.txt.bak"))
        XCTAssertFalse(index.isOpen(path: fx.root + "/di"))
        XCTAssertFalse(index.isOpen(path: fx.root + "/other"))
    }

    /// Read-only libproc query; only asserts on a descriptor this test process opened itself.
    func testOpenFileIndexDetectsOwnOpenDescriptor() throws {
        let opened = try fx.file("held-open.bin")
        let closed = try fx.file("not-open.bin")
        let handle = try XCTUnwrap(FileHandle(forReadingAtPath: opened))
        defer { try? handle.close() }
        let index = OpenFileIndex.build(under: [fx.root])
        XCTAssertTrue(index.isOpen(path: opened))
        XCTAssertTrue(index.isOpen(path: fx.root + "/"))
        if index.isReliable {
            XCTAssertFalse(index.isOpen(path: closed))
        }
    }
}
