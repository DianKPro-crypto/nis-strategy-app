import XCTest
import Foundation
import Darwin
import CleanupCore

final class SafeRemoverTests: XCTestCase {
    private var fx: TempScanTestFixture!
    private let clock = TempScanTestFixture.futureClock()

    override func setUpWithError() throws {
        fx = try TempScanTestFixture()
    }

    override func tearDownWithError() throws {
        fx?.tearDown()
        fx = nil
    }

    private func scanCandidates(open: OpenFileChecking = TempScanTestOpenChecker.never) -> TempScanResult {
        fx.scanner(clock: clock, open: open).scan(isCancelled: { false })
    }

    private func remover(open: OpenFileChecking = TempScanTestOpenChecker.never,
                         clock overrideClock: ClockProviding? = nil) -> SafeRemover {
        SafeRemover(openFiles: open, clock: overrideClock ?? clock)
    }

    private func assertSkipped(_ outcome: ItemOutcome, _ code: SkipCode,
                               file: StaticString = #filePath, line: UInt = #line) {
        if case .skipped(let reason) = outcome {
            XCTAssertEqual(reason.code, code, "detail: \(reason.detail ?? "-")", file: file, line: line)
        } else {
            XCTFail("expected .skipped(\(code)), got \(outcome)", file: file, line: line)
        }
    }

    private func forged(path: String, name: String, isDirectory: Bool, stat st: FileStat) -> TempItemCandidate {
        TempItemCandidate(path: path, rootPath: fx.root, name: name, isDirectory: isDirectory,
                          allocatedBytes: st.allocatedBytes, fileCount: 1, modificationDate: st.mtime,
                          statusChangeDate: st.ctime, device: st.dev, inode: st.ino,
                          ageAtScan: 9 * TempScanTestFixture.day)
    }

    // MARK: Happy paths

    func testRemovesEligibleFileAndReportsAllocatedBytes() throws {
        let path = try fx.file("old.cache", bytes: 50_000)
        let allocated = try fx.stat(path).allocatedBytes
        XCTAssertGreaterThan(allocated, 0)
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        let outcome = remover().remove(candidate)
        XCTAssertEqual(outcome, .deleted(bytes: allocated, files: 1))
        XCTAssertFalse(fx.exists(path))
        XCTAssertTrue(fx.exists(fx.root))
    }

    func testRemovesFullyEligibleDirectory() throws {
        let d = try fx.dir("bundle")
        try fx.file("a", in: d, bytes: 8192)
        let nested = try fx.dir("n", in: d)
        try fx.file("b", in: nested, bytes: 100)
        try fx.file("c", in: nested, bytes: 100)
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: d))
        let outcome = remover().remove(candidate)
        XCTAssertEqual(outcome, .deleted(bytes: candidate.allocatedBytes, files: 3))
        XCTAssertFalse(fx.exists(d))
        XCTAssertTrue(fx.exists(fx.root))
    }

    // MARK: TOCTOU / re-validation

    func testRefusesWhenFileReplacedBySymlinkAfterScan() throws {
        let victim = try fx.file("victim.txt", in: fx.outside)
        let path = try fx.file("swap.tmp")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        try FileManager.default.removeItem(atPath: path)
        try FileManager.default.createSymbolicLink(atPath: path, withDestinationPath: victim)

        assertSkipped(remover().remove(candidate), .changedSinceScan)
        XCTAssertTrue(fx.exists(victim))
        XCTAssertEqual(try fx.stat(path).kind, .symlink, "the symlink itself is left in place")
    }

    func testRefusesWhenInodeChanged() throws {
        let path = try fx.file("rotating.log")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        // Both files exist at the same time, so the replacement necessarily has another inode.
        let replacement = try fx.file("rotating.log.new")
        XCTAssertEqual(rename(replacement, path), 0)
        XCTAssertNotEqual(try fx.stat(path).ino, candidate.inode)

        assertSkipped(remover().remove(candidate), .changedSinceScan)
        XCTAssertTrue(fx.exists(path))
    }

    func testRefusesPathEscapingRootViaDotDot() throws {
        let victim = try fx.file("victim.txt", in: fx.outside)
        let st = try fx.stat(victim)
        let escaping = forged(path: fx.root + "/../outside/victim.txt", name: "victim.txt", isDirectory: false, stat: st)
        assertSkipped(remover().remove(escaping), .outsideAuthorizedRoot)

        let dotted = forged(path: fx.root + "/./victim.txt", name: "victim.txt", isDirectory: false, stat: st)
        assertSkipped(remover().remove(dotted), .outsideAuthorizedRoot)

        let doubleSlash = forged(path: fx.root + "//victim.txt", name: "victim.txt", isDirectory: false, stat: st)
        assertSkipped(remover().remove(doubleSlash), .outsideAuthorizedRoot)

        let sibling = forged(path: fx.outside + "/victim.txt", name: "victim.txt", isDirectory: false, stat: st)
        assertSkipped(remover().remove(sibling), .outsideAuthorizedRoot)
        XCTAssertTrue(fx.exists(victim))
    }

    func testRootIsNeverDeletedEvenIfEmpty() throws {
        let st = try fx.stat(fx.root)
        XCTAssertTrue(scanCandidates().candidates.isEmpty)
        for path in [fx.root, fx.root + "/", fx.root + "/."] {
            let c = forged(path: path, name: (fx.root as NSString).lastPathComponent, isDirectory: true, stat: st)
            if case .deleted = remover().remove(c) { XCTFail("root deleted via \(path)") }
            XCTAssertTrue(fx.exists(fx.root))
        }
        // A child whose inode is the root's own inode is refused as well.
        try fx.dir("child")
        let c = forged(path: fx.root + "/child", name: "child", isDirectory: true, stat: st)
        if case .deleted = remover().remove(c) { XCTFail("deleted a directory with the root's inode") }
        XCTAssertTrue(fx.exists(fx.root))
        XCTAssertTrue(fx.exists(fx.root + "/child"))
    }

    func testRefusesWhenTooRecentAtRemovalTime() throws {
        let path = try fx.file("fresh.tmp")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        assertSkipped(remover(clock: SystemClock()).remove(candidate), .changedSinceScan)
        XCTAssertTrue(fx.exists(path))
    }

    func testRefusesWhenOpenAtRemovalTime() throws {
        let path = try fx.file("busy.tmp")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        assertSkipped(remover(open: TempScanTestOpenChecker.always).remove(candidate), .changedSinceScan)
        assertSkipped(remover(open: OpenFileIndex.unknown(reason: "test")).remove(candidate), .changedSinceScan)
        XCTAssertTrue(fx.exists(path))
    }

    func testRefusesImmutableFile() throws {
        let path = try fx.file("locked.bin")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        try fx.setImmutable(path)
        assertSkipped(remover().remove(candidate), .changedSinceScan)
        XCTAssertTrue(fx.exists(path))
    }

    func testDirectoryWithNewIneligibleEntriesIsPartiallyDeleted() throws {
        let target = try fx.file("precious.txt", in: fx.outside)
        let d = try fx.dir("work")
        let a = try fx.file("a.tmp", in: d)
        let b = try fx.file("b.tmp", in: d)
        let busy = try fx.file("busy.tmp", in: d)
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: d))

        // After the scan: a symlink appears and one file becomes open.
        let lateLink = d + "/late-link"
        try FileManager.default.createSymbolicLink(atPath: lateLink, withDestinationPath: target)
        let outcome = remover(open: TempScanTestOpenChecker(openPaths: [busy])).remove(candidate)

        guard case .partiallyDeleted(let bytes, let files, let skipped) = outcome else {
            return XCTFail("expected partiallyDeleted, got \(outcome)")
        }
        XCTAssertEqual(files, 2)
        XCTAssertEqual(skipped, 2)
        XCTAssertGreaterThan(bytes, 0)
        XCTAssertFalse(fx.exists(a))
        XCTAssertFalse(fx.exists(b))
        XCTAssertTrue(fx.exists(busy))
        XCTAssertEqual(try fx.stat(lateLink).kind, .symlink)
        XCTAssertTrue(fx.exists(target))
        XCTAssertTrue(fx.exists(d), "a non-empty directory is never removed")
    }

    func testRefusesWhenRootIsSymlinkOrUnresolved() throws {
        let path = try fx.file("x.tmp")
        let candidate = try XCTUnwrap(scanCandidates().tempScanCandidate(at: path))
        let link = fx.base + "/root-alias"
        try FileManager.default.createSymbolicLink(atPath: link, withDestinationPath: fx.root)
        let viaLink = TempItemCandidate(path: link + "/x.tmp", rootPath: link, name: "x.tmp", isDirectory: false,
                                        allocatedBytes: candidate.allocatedBytes, fileCount: 1,
                                        modificationDate: candidate.modificationDate,
                                        statusChangeDate: candidate.statusChangeDate, device: candidate.device,
                                        inode: candidate.inode, ageAtScan: candidate.ageAtScan)
        assertSkipped(remover().remove(viaLink), .rootNotAuthorized)
        XCTAssertTrue(fx.exists(path))
    }
}
