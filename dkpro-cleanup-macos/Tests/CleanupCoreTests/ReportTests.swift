import XCTest
@testable import CleanupCore

private enum ReportFixtures {
    static let root = "/private/var/folders/xx/abc/T"
    static let start = Date(timeIntervalSince1970: 1_750_000_000)

    static func temp(_ name: String, bytes: Int64, files: Int) -> TempItemCandidate {
        TempItemCandidate(path: root + "/" + name, rootPath: root, name: name, isDirectory: files > 1,
                          allocatedBytes: bytes, fileCount: files,
                          modificationDate: start.addingTimeInterval(-10 * 86_400),
                          statusChangeDate: start.addingTimeInterval(-10 * 86_400),
                          device: 1, inode: UInt64(bytes), ageAtScan: 10 * 86_400)
    }

    static func browser(pid: Int32, eligible: Bool) -> BrowserCandidate {
        BrowserCandidate(family: eligible ? .chromeForTesting : .chrome, tool: eligible ? .puppeteer : .unknown,
                         rootPID: pid, startTime: start.addingTimeInterval(-Double(pid)),
                         executablePath: eligible ? "/Users/u/.cache/puppeteer/chrome/mac_arm-1/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
                                                  : "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                         profilePath: nil, helperPIDs: [], isHeadless: eligible, visibleWindowCount: eligible ? 0 : 3,
                         signals: [], verdict: eligible ? .automation : .personal,
                         protection: eligible ? nil : SkipReason(.personalBrowser), fingerprint: "fp\(pid)")
    }

    static let disk = DiskSnapshot(volumeName: "Macintosh HD", totalBytes: 500_000_000_000, availableBytes: 200_000_000_000)
    static let memory = MemorySnapshot(physicalMemoryBytes: 17_179_869_184,
                                       topApps: [AppMemoryUsage(name: "Google Chrome", bundlePath: "/Applications/Google Chrome.app",
                                                                footprintBytes: 2_147_483_648, percentOfRAM: 12.5, processCount: 14)],
                                       isPartial: true)
}

final class ReportTests: XCTestCase {

    private func makeScenario() -> (ScanResult, CleanupPlan, ExecutionSummary) {
        let t1 = ReportFixtures.temp("t1", bytes: 1_000, files: 1)
        let t2 = ReportFixtures.temp("t2", bytes: 500, files: 3)
        let t3 = ReportFixtures.temp("t3", bytes: 700, files: 1)
        let t4 = ReportFixtures.temp("t4", bytes: 900, files: 1)
        let t5 = ReportFixtures.temp("t5", bytes: 300, files: 1)   // deselected
        let b1 = ReportFixtures.browser(pid: 101, eligible: true)
        let b2 = ReportFixtures.browser(pid: 102, eligible: true)
        let b3 = ReportFixtures.browser(pid: 103, eligible: true) // deselected
        let personal = ReportFixtures.browser(pid: 1332, eligible: false)
        let skippedTemp = SkippedTempItem(path: ReportFixtures.root + "/ccd-ssh.501", reason: SkipReason(.unsupportedFileType))

        let scan = ScanResult(startedAt: ReportFixtures.start, finishedAt: ReportFixtures.start.addingTimeInterval(3),
                              temp: TempScanResult(roots: [ReportFixtures.root], candidates: [t1, t2, t3, t4, t5],
                                                   skipped: [skippedTemp]),
                              browsers: [b1, b2, b3, personal],
                              notices: [ScanNotice(.agentControlledPersonalBrowser)])
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [t1.id, t2.id, t3.id, t4.id],
                               selectedBrowserIDs: [b1.id, b2.id, personal.id], confirmedAt: ReportFixtures.start.addingTimeInterval(20))
        let results: [ItemResult] = [
            ItemResult(id: b1.id, category: .browser, label: "Chrome for Testing (101)", outcome: .closed),
            ItemResult(id: b2.id, category: .browser, label: "Chrome for Testing (102)", outcome: .notResponding),
            ItemResult(id: t1.id, category: .tempFile, label: t1.path, outcome: .deleted(bytes: 1_000, files: 1)),
            ItemResult(id: t2.id, category: .tempFile, label: t2.path, outcome: .partiallyDeleted(bytes: 500, files: 3, skipped: 1)),
            ItemResult(id: t3.id, category: .tempFile, label: t3.path, outcome: .failed("unlinkat: Operation not permitted")),
            ItemResult(id: t4.id, category: .tempFile, label: t4.path, outcome: .skipped(SkipReason(.changedSinceScan, detail: "mtime"))),
        ]
        let summary = ExecutionSummary(startedAt: ReportFixtures.start.addingTimeInterval(21),
                                       finishedAt: ReportFixtures.start.addingTimeInterval(72),
                                       results: results, wasCancelled: false)
        return (scan, plan, summary)
    }

    func testReportBuilderAccuracy() {
        let (scan, plan, summary) = makeScenario()
        // The personal browser id in the selection is filtered out by the contract.
        XCTAssertEqual(plan.selectedBrowsers.count, 2)
        let report = ReportBuilder.build(scan: scan, plan: plan, summary: summary,
                                         disk: ReportFixtures.disk, memory: ReportFixtures.memory)
        XCTAssertEqual(report.freedBytes, 1_500)
        XCTAssertEqual(report.tempFilesDeleted, 4)
        XCTAssertEqual(report.tempItemsDeleted, 1)
        XCTAssertEqual(report.browsersClosed, 1)
        XCTAssertEqual(report.browsersNotResponding, 1)
        XCTAssertEqual(report.skippedCount, 2)
        XCTAssertEqual(report.protectedCount, 2)      // 1 skipped temp + 1 personal browser
        XCTAssertEqual(report.deselectedCount, 2)     // t5 + b3
        XCTAssertEqual(report.duration, 72, accuracy: 1e-9)
        XCTAssertEqual(report.failures, ["unlinkat: Operation not permitted"])
        XCTAssertEqual(report.date, summary.finishedAt)
        XCTAssertFalse(report.wasCancelled)
        XCTAssertEqual(report.results, summary.results)
        XCTAssertEqual(report.disk, ReportFixtures.disk)
        XCTAssertEqual(report.memory, ReportFixtures.memory)
    }

    func testReportBuilderCancelledEmptyRun() {
        let (scan, _, _) = makeScenario()
        let plan = CleanupPlan(scan: scan, selectedTempIDs: [], selectedBrowserIDs: [], confirmedAt: ReportFixtures.start)
        let summary = ExecutionSummary(startedAt: ReportFixtures.start, finishedAt: ReportFixtures.start.addingTimeInterval(5),
                                       results: [], wasCancelled: true)
        let report = ReportBuilder.build(scan: scan, plan: plan, summary: summary,
                                         disk: ReportFixtures.disk, memory: ReportFixtures.memory)
        XCTAssertEqual(report.freedBytes, 0)
        XCTAssertEqual(report.skippedCount, 0)
        XCTAssertEqual(report.deselectedCount, 5 + 3)
        XCTAssertTrue(report.wasCancelled)
    }

    func testCSVHeaderAndRFC4180Quoting() {
        let tricky = "/private/var/folders/xx/abc/T/a,b \"c\"\nd"
        let report = CleanupReport(date: ReportFixtures.start, duration: 1, freedBytes: 10, disk: ReportFixtures.disk,
                                   memory: ReportFixtures.memory, tempFilesDeleted: 1, tempItemsDeleted: 1, browsersClosed: 0,
                                   browsersNotResponding: 0, skippedCount: 1, protectedCount: 0, deselectedCount: 0,
                                   failures: [], wasCancelled: false,
                                   results: [
                                       ItemResult(id: "temp:" + tricky, category: .tempFile, label: tricky,
                                                  outcome: .deleted(bytes: 10, files: 1)),
                                       ItemResult(id: "temp:/x", category: .tempFile, label: "/x",
                                                  outcome: .skipped(SkipReason(.openByProcess, detail: "pid 42"))),
                                       ItemResult(id: "temp:/y", category: .tempFile, label: "=HYPERLINK(1)",
                                                  outcome: .failed("boom, \"bad\"")),
                                   ])
        let csv = ReportExporter.csv(report)
        XCTAssertTrue(csv.hasPrefix("category,label,outcome,bytes,files,detail\r\n"))
        XCTAssertTrue(csv.contains("tempFile,\"/private/var/folders/xx/abc/T/a,b \"\"c\"\"\nd\",deleted,10,1,\r\n"))
        XCTAssertTrue(csv.contains("tempFile,/x,skipped,,,openByProcess: pid 42\r\n"))
        // Formula prefix neutralized, and quotes doubled.
        XCTAssertTrue(csv.contains("tempFile,'=HYPERLINK(1),failed,,,\"boom, \"\"bad\"\"\"\r\n"))
        XCTAssertTrue(csv.hasSuffix("\r\n"))
    }

    func testJSONRoundTripDecodesEqual() throws {
        let (scan, plan, summary) = makeScenario()
        let report = ReportBuilder.build(scan: scan, plan: plan, summary: summary,
                                         disk: ReportFixtures.disk, memory: ReportFixtures.memory)
        let data = try ReportExporter.json(report)
        let text = String(decoding: data, as: UTF8.self)
        XCTAssertTrue(text.contains("\n"), "pretty printed")
        XCTAssertTrue(text.contains("2025-06-15T"), "ISO 8601 dates")
        let decoded = try ReportExporter.decodeJSON(data)
        XCTAssertEqual(decoded, report)
        // Deterministic output (sorted keys).
        XCTAssertEqual(try ReportExporter.json(decoded), data)
    }

    func testFormattingIsLocaleAwareAndNonEmpty() {
        XCTAssertFalse(Formatting.bytes(1_500_000_000).isEmpty)
        XCTAssertEqual(Formatting.percent(12.34, locale: Locale(identifier: "en_US")), "12.3%")
        let fr = Formatting.percent(12.34, locale: Locale(identifier: "fr_FR"))
        XCTAssertTrue(fr.contains("12,3"), fr)
        let d = Formatting.duration(72, locale: Locale(identifier: "fr_FR"))
        XCTAssertTrue(d.contains("1") && d.contains("12"), d)
        XCTAssertFalse(Formatting.duration(0).isEmpty)
        XCTAssertFalse(Formatting.duration(-5).isEmpty)
    }
}
