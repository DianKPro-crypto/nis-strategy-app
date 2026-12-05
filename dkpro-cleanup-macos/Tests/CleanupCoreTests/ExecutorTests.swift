import XCTest
@testable import CleanupCore

// MARK: - Fakes (no real processes, no real files)

private final class ExecFakeCloser: BrowserClosing, @unchecked Sendable {
    private let lock = NSLock()
    private var _closed: [String] = []
    private var _started: Int = 0
    let delayNanos: UInt64

    init(delayNanos: UInt64 = 0) { self.delayNanos = delayNanos }

    var closed: [String] { lock.lock(); defer { lock.unlock() }; return _closed }
    var started: Int { lock.lock(); defer { lock.unlock() }; return _started }

    func close(_ candidate: BrowserCandidate) async -> ItemOutcome {
        lock.lock(); _started += 1; lock.unlock()
        if delayNanos > 0 { try? await Task.sleep(nanoseconds: delayNanos) }
        lock.lock(); _closed.append(candidate.id); lock.unlock()
        return .closed
    }
}

private final class ExecFakeRemover: TempItemRemoving, @unchecked Sendable {
    private let lock = NSLock()
    private var _removed: [String] = []
    let delayMicros: UInt32

    init(delayMicros: UInt32 = 0) { self.delayMicros = delayMicros }

    var removed: [String] { lock.lock(); defer { lock.unlock() }; return _removed }

    func remove(_ candidate: TempItemCandidate) -> ItemOutcome {
        if delayMicros > 0 { usleep(delayMicros) }
        lock.lock(); _removed.append(candidate.path); lock.unlock()
        return .deleted(bytes: candidate.allocatedBytes, files: candidate.fileCount)
    }
}

private final class ExecProgressRecorder: @unchecked Sendable {
    private let lock = NSLock()
    private var _events: [ExecutionProgress] = []
    var events: [ExecutionProgress] { lock.lock(); defer { lock.unlock() }; return _events }
    func record(_ p: ExecutionProgress) { lock.lock(); _events.append(p); lock.unlock() }
}

private struct ExecFixedClock: ClockProviding {
    let date: Date
    func now() -> Date { date }
}

// MARK: - Builders

private enum ExecFixtures {
    static let root = "/private/var/folders/xx/abc/T"
    static let base = Date(timeIntervalSince1970: 1_700_000_000)

    static func temp(_ name: String, bytes: Int64 = 4096, files: Int = 1) -> TempItemCandidate {
        TempItemCandidate(path: root + "/" + name, rootPath: root, name: name, isDirectory: files > 1,
                          allocatedBytes: bytes, fileCount: files,
                          modificationDate: base.addingTimeInterval(-30 * 86_400),
                          statusChangeDate: base.addingTimeInterval(-30 * 86_400),
                          device: 1, inode: UInt64(name.utf8.reduce(0) { $0 &+ Int($1) }), ageAtScan: 30 * 86_400)
    }

    static func browser(pid: Int32, eligible: Bool) -> BrowserCandidate {
        BrowserCandidate(family: .chromeForTesting, tool: .playwright, rootPID: pid,
                         startTime: base.addingTimeInterval(Double(pid)),
                         executablePath: "/Users/u/Library/Caches/ms-playwright/chromium-1/chrome-mac/Chromium.app/Contents/MacOS/Chromium",
                         profilePath: "/private/var/folders/xx/abc/T/playwright_chromiumdev_profile-\(pid)",
                         helperPIDs: [pid + 1], isHeadless: true, visibleWindowCount: 0,
                         signals: [AutomationSignal(code: .enableAutomationFlag, strength: .strong, detail: "--enable-automation")],
                         verdict: eligible ? .automation : .personal,
                         protection: eligible ? nil : SkipReason(.personalBrowser),
                         fingerprint: "fp-\(pid)")
    }

    static func scan(temps: [TempItemCandidate], browsers: [BrowserCandidate]) -> ScanResult {
        ScanResult(startedAt: base, finishedAt: base.addingTimeInterval(2),
                   temp: TempScanResult(roots: [root], candidates: temps, skipped: []),
                   browsers: browsers, notices: [])
    }
}

// MARK: - Tests

final class ExecutorTests: XCTestCase {

    func testActsOnlyOnSelectedAndEligibleItems() async {
        let eligible = ExecFixtures.browser(pid: 100, eligible: true)
        let eligibleUnselected = ExecFixtures.browser(pid: 200, eligible: true)
        let personal = ExecFixtures.browser(pid: 300, eligible: false)
        let t1 = ExecFixtures.temp("a.tmp")
        let t2 = ExecFixtures.temp("b.tmp")
        let scan = ExecFixtures.scan(temps: [t1, t2], browsers: [eligible, eligibleUnselected, personal])
        // The protected browser id is deliberately placed in the selection: it must NOT be closed.
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [t1.id, "temp:/etc/passwd"],
                               selectedBrowserIDs: [eligible.id, personal.id], confirmedAt: ExecFixtures.base)

        let closer = ExecFakeCloser()
        let remover = ExecFakeRemover()
        let executor = CleanupExecutor(remover: remover, closer: closer, clock: ExecFixedClock(date: ExecFixtures.base))
        let summary = await executor.execute(plan: plan, progress: { _ in })

        XCTAssertEqual(closer.closed, [eligible.id])
        XCTAssertFalse(closer.closed.contains(personal.id))
        XCTAssertFalse(closer.closed.contains(eligibleUnselected.id))
        XCTAssertEqual(remover.removed, [t1.path])
        XCTAssertEqual(summary.results.map(\.id), [eligible.id, t1.id])
        XCTAssertEqual(summary.results.first?.category, .browser)
        XCTAssertFalse(summary.wasCancelled)
    }

    func testBrowsersAreProcessedBeforeTempFiles() async {
        let b = ExecFixtures.browser(pid: 10, eligible: true)
        let t = ExecFixtures.temp("x")
        let scan = ExecFixtures.scan(temps: [t], browsers: [b])
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [t.id], selectedBrowserIDs: [b.id], confirmedAt: ExecFixtures.base)
        let executor = CleanupExecutor(remover: ExecFakeRemover(), closer: ExecFakeCloser())
        let summary = await executor.execute(plan: plan, progress: { _ in })
        XCTAssertEqual(summary.results.map(\.category), [.browser, .tempFile])
        XCTAssertEqual(summary.results[0].outcome, .closed)
        XCTAssertEqual(summary.results[1].outcome, .deleted(bytes: 4096, files: 1))
    }

    func testCandidateEqualToRootOrEscapingIsNeverRemoved() async {
        let root = ExecFixtures.root
        let rootItself = TempItemCandidate(path: root, rootPath: root, name: "T", isDirectory: true, allocatedBytes: 1,
                                           fileCount: 1, modificationDate: ExecFixtures.base, statusChangeDate: ExecFixtures.base,
                                           device: 1, inode: 1, ageAtScan: 30 * 86_400)
        let escaping = TempItemCandidate(path: root + "/../../../Users/u/Documents", rootPath: root, name: "Documents",
                                         isDirectory: true, allocatedBytes: 1, fileCount: 1,
                                         modificationDate: ExecFixtures.base, statusChangeDate: ExecFixtures.base,
                                         device: 1, inode: 2, ageAtScan: 30 * 86_400)
        let scan = ExecFixtures.scan(temps: [rootItself, escaping], browsers: [])
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [rootItself.id, escaping.id], selectedBrowserIDs: [],
                               confirmedAt: ExecFixtures.base)
        let remover = ExecFakeRemover()
        let summary = await CleanupExecutor(remover: remover, closer: ExecFakeCloser()).execute(plan: plan, progress: { _ in })
        XCTAssertTrue(remover.removed.isEmpty)
        XCTAssertEqual(summary.results.count, 2)
        for result in summary.results {
            guard case .skipped(let reason) = result.outcome else { return XCTFail("expected skipped") }
            XCTAssertEqual(reason.code, .outsideAuthorizedRoot)
        }
    }

    func testEmptyPlanProducesEmptySummary() async {
        let scan = ExecFixtures.scan(temps: [ExecFixtures.temp("a")], browsers: [ExecFixtures.browser(pid: 1, eligible: true)])
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [], selectedBrowserIDs: [], confirmedAt: ExecFixtures.base)
        XCTAssertTrue(plan.isEmpty)
        let recorder = ExecProgressRecorder()
        let closer = ExecFakeCloser()
        let remover = ExecFakeRemover()
        let summary = await CleanupExecutor(remover: remover, closer: closer)
            .execute(plan: plan, progress: { recorder.record($0) })
        XCTAssertTrue(summary.results.isEmpty)
        XCTAssertFalse(summary.wasCancelled)
        XCTAssertTrue(recorder.events.isEmpty)
        XCTAssertTrue(closer.closed.isEmpty)
        XCTAssertTrue(remover.removed.isEmpty)
        XCTAssertGreaterThanOrEqual(summary.finishedAt, summary.startedAt)
    }

    func testProgressIsMonotonic() async {
        let browsers = [ExecFixtures.browser(pid: 11, eligible: true), ExecFixtures.browser(pid: 22, eligible: true)]
        let temps = (0..<4).map { ExecFixtures.temp("f\($0)") }
        let scan = ExecFixtures.scan(temps: temps, browsers: browsers)
        let plan = CleanupPlan(scan: scan, selectedTempIDs: Set(temps.map(\.id)), selectedBrowserIDs: Set(browsers.map(\.id)),
                               confirmedAt: ExecFixtures.base)
        let recorder = ExecProgressRecorder()
        let executor = CleanupExecutor(remover: ExecFakeRemover(delayMicros: 1_000), closer: ExecFakeCloser(delayNanos: 1_000_000))
        let summary = await executor.execute(plan: plan, progress: { recorder.record($0) })

        let events = recorder.events
        XCTAssertEqual(events.map(\.completed), [1, 2, 3, 4, 5, 6])
        XCTAssertTrue(events.allSatisfy { $0.total == 6 })
        var last: Double = 0
        for event in events {
            XCTAssertGreaterThan(event.fraction, last)
            last = event.fraction
        }
        XCTAssertEqual(last, 1, accuracy: 1e-9)
        XCTAssertEqual(summary.results.count, 6)
    }

    /// Cancels the executing task from inside the first progress callback (deterministic).
    func testCancellationAfterFirstItemSkipsRemaining() async {
        let browsers = [ExecFixtures.browser(pid: 11, eligible: true), ExecFixtures.browser(pid: 22, eligible: true)]
        let temps = [ExecFixtures.temp("a"), ExecFixtures.temp("b")]
        let scan = ExecFixtures.scan(temps: temps, browsers: browsers)
        let plan = CleanupPlan(scan: scan, selectedTempIDs: Set(temps.map(\.id)), selectedBrowserIDs: Set(browsers.map(\.id)),
                               confirmedAt: ExecFixtures.base)
        let closer = ExecFakeCloser(delayNanos: 20_000_000)
        let remover = ExecFakeRemover(delayMicros: 20_000)
        let recorder = ExecProgressRecorder()
        let executor = CleanupExecutor(remover: remover, closer: closer)

        let task = Task { () -> ExecutionSummary in
            await executor.execute(plan: plan, progress: { progress in
                recorder.record(progress)
                if progress.completed == 1 {
                    withUnsafeCurrentTask { current in current?.cancel() }
                }
            })
        }
        let summary = await task.value

        XCTAssertTrue(summary.wasCancelled)
        XCTAssertEqual(summary.results.count, 4)
        XCTAssertEqual(summary.results[0].outcome, .closed)
        for result in summary.results.dropFirst() {
            XCTAssertEqual(result.outcome, .skipped(SkipReason(.cancelled)))
        }
        XCTAssertEqual(closer.closed.count, 1)
        XCTAssertTrue(remover.removed.isEmpty)
        XCTAssertEqual(recorder.events.map(\.completed), [1, 2, 3, 4])
    }

    /// Cancels the Task from outside while the first (slow) item is in progress.
    func testExternalTaskCancellationDuringFirstItem() async throws {
        let browsers = [ExecFixtures.browser(pid: 11, eligible: true), ExecFixtures.browser(pid: 22, eligible: true)]
        let temps = [ExecFixtures.temp("a")]
        let scan = ExecFixtures.scan(temps: temps, browsers: browsers)
        let plan = CleanupPlan(scan: scan, selectedTempIDs: Set(temps.map(\.id)), selectedBrowserIDs: Set(browsers.map(\.id)),
                               confirmedAt: ExecFixtures.base)
        let closer = ExecFakeCloser(delayNanos: 300_000_000)
        let remover = ExecFakeRemover()
        let executor = CleanupExecutor(remover: remover, closer: closer)

        let task = Task { () -> ExecutionSummary in
            await executor.execute(plan: plan, progress: { _ in })
        }
        let deadline = Date().addingTimeInterval(5)
        while closer.started == 0 && Date() < deadline {
            try await Task.sleep(nanoseconds: 1_000_000)
        }
        XCTAssertEqual(closer.started, 1)
        task.cancel()
        let summary = await task.value

        XCTAssertTrue(summary.wasCancelled)
        XCTAssertEqual(summary.results.count, 3)
        XCTAssertEqual(summary.results[0].outcome, .closed)
        XCTAssertEqual(summary.results[1].outcome, .skipped(SkipReason(.cancelled)))
        XCTAssertEqual(summary.results[2].outcome, .skipped(SkipReason(.cancelled)))
        XCTAssertEqual(closer.started, 1)
        XCTAssertTrue(remover.removed.isEmpty)
    }
}
