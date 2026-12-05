import XCTest
@testable import CleanupCore

/// Records every termination request. There is no force-kill API to record: the protocol has none.
final class BrowserTestFakeSignaler: ProcessSignaling, @unchecked Sendable {
    private let lock = NSLock()
    private var _terminationRequests: [Int32] = []
    private let diesOnTerm: Bool
    private let deliverSucceeds: Bool

    init(diesOnTerm: Bool, deliverSucceeds: Bool = true) {
        self.diesOnTerm = diesOnTerm
        self.deliverSucceeds = deliverSucceeds
    }

    var terminationRequests: [Int32] {
        lock.lock(); defer { lock.unlock() }
        return _terminationRequests
    }

    func requestTermination(pid: Int32) -> Bool {
        lock.lock(); defer { lock.unlock() }
        _terminationRequests.append(pid)
        return deliverSucceeds
    }

    func isAlive(pid: Int32) -> Bool {
        lock.lock(); defer { lock.unlock() }
        if _terminationRequests.contains(pid) && diesOnTerm { return false }
        return true
    }
}

final class BrowserCloserTests: XCTestCase {
    private var fixtureDir: URL!
    private let classifier = BrowserClassifier(homeDirectory: BrowserFixtures.home)

    override func setUpWithError() throws {
        try super.setUpWithError()
        fixtureDir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: fixtureDir, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        if let dir = fixtureDir { try? FileManager.default.removeItem(at: dir) }
        fixtureDir = nil
        try super.tearDownWithError()
    }

    private func scannedPlaywrightCandidate() -> BrowserCandidate {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(), activity: BrowserFixtures.activity())
        let c = result.candidates.first!
        XCTAssertTrue(c.isEligible)
        return c
    }

    private func makeCloser(processes: [ProcessSnapshot], activity: ActivityState, signaler: BrowserTestFakeSignaler,
                            grace: TimeInterval = 1, poll: TimeInterval = 0.05) -> BrowserCloser {
        BrowserCloser(lister: BrowserTestFakeLister(processes: processes),
                      signaler: signaler,
                      activity: BrowserTestFakeActivity(state: activity),
                      classifier: classifier,
                      gracePeriod: grace,
                      pollInterval: poll)
    }

    func testPIDReuseIsSkippedWithoutSignal() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        // Same PID, different start time: a different process now owns the PID.
        let reused = BrowserFixtures.playwrightTree(start: BrowserFixtures.t0.addingTimeInterval(100))
        let closer = makeCloser(processes: reused, activity: BrowserFixtures.activity(), signaler: signaler)
        let outcome = await closer.close(candidate)
        XCTAssertEqual(outcome, .skipped(SkipReason(.changedSinceScan, detail: "process 5000 not found or changed")))
        XCTAssertTrue(signaler.terminationRequests.isEmpty)
    }

    func testChangedArgumentsFingerprintIsSkippedWithoutSignal() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        var procs = BrowserFixtures.playwrightTree()
        let root = procs[1]
        procs[1] = ProcessSnapshot(pid: root.pid, ppid: root.ppid, uid: root.uid, startTime: root.startTime,
                                   executablePath: root.executablePath, arguments: root.arguments + ["--extra"])
        let closer = makeCloser(processes: procs, activity: BrowserFixtures.activity(), signaler: signaler)
        let outcome = await closer.close(candidate)
        guard case .skipped(let reason) = outcome else { return XCTFail("expected skipped, got \(outcome)") }
        XCTAssertEqual(reason.code, .changedSinceScan)
        XCTAssertTrue(signaler.terminationRequests.isEmpty)
    }

    func testProcessGoneIsSkippedWithoutSignal() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        let closer = makeCloser(processes: [], activity: BrowserFixtures.activity(), signaler: signaler)
        let outcome = await closer.close(candidate)
        guard case .skipped(let reason) = outcome else { return XCTFail("expected skipped") }
        XCTAssertEqual(reason.code, .changedSinceScan)
        XCTAssertTrue(signaler.terminationRequests.isEmpty)
    }

    func testBecameFrontmostIsSkippedWithoutSignal() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        let closer = makeCloser(processes: BrowserFixtures.playwrightTree(),
                                activity: BrowserFixtures.activity(frontmost: 5000), signaler: signaler)
        let outcome = await closer.close(candidate)
        guard case .skipped(let reason) = outcome else { return XCTFail("expected skipped") }
        XCTAssertEqual(reason.code, .activelyUsed)
        XCTAssertTrue(signaler.terminationRequests.isEmpty)
    }

    func testIneligibleCandidateIsRefused() async {
        let result = classifier.classify(processes: BrowserFixtures.personalChromeTree(), activity: BrowserFixtures.activity())
        let personal = result.candidates.first!
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        let closer = makeCloser(processes: BrowserFixtures.personalChromeTree(), activity: BrowserFixtures.activity(),
                                signaler: signaler)
        let outcome = await closer.close(personal)
        guard case .skipped(let reason) = outcome else { return XCTFail("expected skipped") }
        XCTAssertEqual(reason.code, .personalBrowser)
        XCTAssertTrue(signaler.terminationRequests.isEmpty)
    }

    func testNormalPathSendsOneSIGTERMAndCloses() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true)
        let closer = makeCloser(processes: BrowserFixtures.playwrightTree(), activity: BrowserFixtures.activity(),
                                signaler: signaler)
        let outcome = await closer.close(candidate)
        XCTAssertEqual(outcome, .closed)
        XCTAssertEqual(signaler.terminationRequests, [5000])
    }

    func testStillAliveAfterGraceIsNotRespondingWithSingleSignal() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: false)
        let closer = makeCloser(processes: BrowserFixtures.playwrightTree(), activity: BrowserFixtures.activity(),
                                signaler: signaler, grace: 0.3, poll: 0.05)
        let started = Date()
        let outcome = await closer.close(candidate)
        XCTAssertEqual(outcome, .notResponding)
        XCTAssertEqual(signaler.terminationRequests, [5000])
        XCTAssertGreaterThanOrEqual(Date().timeIntervalSince(started), 0.25)
    }

    func testSignalDeliveryFailureIsReportedAsFailed() async {
        let candidate = scannedPlaywrightCandidate()
        let signaler = BrowserTestFakeSignaler(diesOnTerm: true, deliverSucceeds: false)
        let closer = makeCloser(processes: BrowserFixtures.playwrightTree(), activity: BrowserFixtures.activity(),
                                signaler: signaler)
        let outcome = await closer.close(candidate)
        guard case .failed = outcome else { return XCTFail("expected failed, got \(outcome)") }
        XCTAssertEqual(signaler.terminationRequests, [5000])
    }
}
