import XCTest
@testable import CleanupCore

// MARK: - Fakes (browser area)

struct BrowserTestFakeLister: ProcessListing {
    let processes: [ProcessSnapshot]
    var shouldThrow: Bool = false
    func snapshot() throws -> [ProcessSnapshot] {
        if shouldThrow { throw CleanupError.processListUnavailable("fake failure") }
        return processes
    }
}

struct BrowserTestFakeActivity: ActivityProviding {
    let state: ActivityState
    func currentActivity() -> ActivityState { state }
}

enum BrowserFixtures {
    static let home: String = "/Users/dian"
    static let t0: Date = Date(timeIntervalSince1970: 1_780_000_000)

    static func proc(_ pid: Int32, _ ppid: Int32, _ path: String, _ args: [String] = [],
                     start: Date = BrowserFixtures.t0) -> ProcessSnapshot {
        ProcessSnapshot(pid: pid, ppid: ppid, uid: 501, startTime: start, executablePath: path, arguments: args)
    }

    static func activity(frontmost: Int32? = nil, recent: Set<Int32> = [], coverage: TimeInterval = 600,
                         windows: [Int32: Int] = [:]) -> ActivityState {
        ActivityState(frontmostPID: frontmost, recentlyActivePIDs: recent, observationCoverage: coverage,
                      onscreenWindowCounts: windows)
    }

    static let chromePath: String = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
    static let chromeHelperBase: String =
        "/Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Versions/131.0.6778.86/Helpers/"

    /// The user's real process tree (ps capture): personal Chrome, helpers, PWA shim, agent native hosts, Claude Electron.
    static func personalChromeTree() -> [ProcessSnapshot] {
        [
            proc(1332, 1, chromePath, []),
            proc(1340, 1332, chromeHelperBase + "Google Chrome Helper (Aperitif).app/Contents/MacOS/Google Chrome Helper (Aperitif)",
                 ["--type=gpu-process", "--gpu-preferences=UAAAAAAAAAAgAAAEAAAAAAAAAAAAAAAAAABgAAMAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAIAAAAAAAAAAgAAAAAAAAA"]),
            proc(1341, 1332, chromeHelperBase + "Google Chrome Helper (Aperitif).app/Contents/MacOS/Google Chrome Helper (Aperitif)",
                 ["--type=utility", "--utility-sub-type=network.mojom.NetworkService"]),
            proc(1350, 1332, chromeHelperBase + "Google Chrome Helper (Aperitif Renderer).app/Contents/MacOS/Google Chrome Helper (Aperitif Renderer)",
                 ["--type=renderer", "--lang=fr"]),
            proc(1400, 1, home + "/Applications/Chrome Apps.localized/ElevenLabs.app/Contents/MacOS/app_mode_loader",
                 ["--launched-by-chrome-process-id=1332"]),
            proc(1410, 1332, "/Applications/Claude.app/Contents/Helpers/chrome-native-host",
                 ["chrome-extension://fcoeoabgfenejglbffodgkkbkcdhcgfn/"]),
            proc(1420, 1332, home + "/.codex/chrome-extension/host/ChatGPT for Chrome",
                 ["chrome-extension://hehggadaopoacecdllhhajmbjkdcmajg/"]),
            proc(900, 1, "/Applications/Claude.app/Contents/MacOS/Claude", []),
            proc(910, 900, "/Applications/Claude.app/Contents/Frameworks/Claude Helper (Renderer).app/Contents/MacOS/Claude Helper (Renderer)",
                 ["--type=renderer", "--user-data-dir=" + home + "/Library/Application Support/Claude"]),
        ]
    }

    static let playwrightChromiumPath: String =
        home + "/Library/Caches/ms-playwright/chromium-1140/chrome-mac/Chromium.app/Contents/MacOS/Chromium"

    static func playwrightTree(rootPID: Int32 = 5000, start: Date = BrowserFixtures.t0) -> [ProcessSnapshot] {
        [
            proc(4990, 1, "/opt/homebrew/bin/node", [home + "/project/node_modules/.bin/playwright", "test"]),
            proc(rootPID, 4990, playwrightChromiumPath,
                 ["--enable-automation", "--remote-debugging-pipe",
                  "--user-data-dir=/var/folders/xx/T/playwright_chromiumdev_profile-abc", "about:blank"], start: start),
            proc(rootPID + 1, rootPID,
                 home + "/Library/Caches/ms-playwright/chromium-1140/chrome-mac/Chromium.app/Contents/Frameworks/Chromium Framework.framework/Versions/130.0/Helpers/Chromium Helper (Renderer).app/Contents/MacOS/Chromium Helper (Renderer)",
                 ["--type=renderer"], start: start),
        ]
    }
}

final class BrowserClassifierTests: XCTestCase {
    private var fixtureDir: URL!
    private let classifier = BrowserClassifier(homeDirectory: BrowserFixtures.home)

    override func setUpWithError() throws {
        try super.setUpWithError()
        // Pure tests: the fixture directory only guarantees nothing leaks onto the real system.
        fixtureDir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: fixtureDir, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        if let dir = fixtureDir { try? FileManager.default.removeItem(at: dir) }
        fixtureDir = nil
        try super.tearDownWithError()
    }

    // MARK: Ground truth

    func testPersonalChromeTreeIsProtectedWithAgentNotice() {
        let result = classifier.classify(processes: BrowserFixtures.personalChromeTree(),
                                         activity: BrowserFixtures.activity(frontmost: 1332, recent: [1332], coverage: 30,
                                                                            windows: [1332: 3]))
        XCTAssertEqual(result.candidates.count, 1)
        guard let chrome = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(chrome.family, .chrome)
        XCTAssertEqual(chrome.rootPID, 1332)
        XCTAssertEqual(chrome.verdict, .personal)
        XCTAssertEqual(chrome.protection?.code, .personalBrowser)
        XCTAssertFalse(chrome.isEligible)
        XCTAssertNil(chrome.profilePath)
        XCTAssertTrue(chrome.signals.isEmpty)
        XCTAssertEqual(chrome.helperPIDs, [1340, 1341, 1350, 1410, 1420])
        XCTAssertEqual(chrome.visibleWindowCount, 3)

        let agent = result.notices.filter { $0.code == .agentControlledPersonalBrowser }
        XCTAssertEqual(agent.count, 1)
        XCTAssertTrue(agent.first?.detail?.contains("chrome-native-host") ?? false)
        XCTAssertTrue(agent.first?.detail?.contains("ChatGPT for Chrome") ?? false)
        XCTAssertFalse(result.notices.contains { $0.code == .safariAutomationDetected })
    }

    func testPWAShimAndElectronAppsAreNotBrowsers() {
        let result = classifier.classify(processes: BrowserFixtures.personalChromeTree(),
                                         activity: BrowserFixtures.activity())
        XCTAssertFalse(result.candidates.contains { $0.executablePath.contains("app_mode_loader") })
        XCTAssertFalse(result.candidates.contains { $0.executablePath.contains("Claude.app") })
        XCTAssertNil(BrowserCatalog.family(forExecutable: BrowserFixtures.home + "/Applications/Chrome Apps.localized/ElevenLabs.app/Contents/MacOS/app_mode_loader"))
        XCTAssertNil(BrowserCatalog.family(forExecutable: "/Applications/Claude.app/Contents/MacOS/Claude"))
        XCTAssertNil(BrowserCatalog.family(forExecutable: BrowserFixtures.chromeHelperBase + "Google Chrome Helper (Aperitif).app/Contents/MacOS/Google Chrome Helper (Aperitif)"))
        XCTAssertNil(BrowserCatalog.family(forExecutable: "/Applications/Claude.app/Contents/Helpers/chrome-native-host"))
    }

    func testCatalogFamilies() {
        XCTAssertEqual(BrowserCatalog.family(forExecutable: BrowserFixtures.chromePath), .chrome)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary"), .chrome)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/x/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"), .chromeForTesting)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: BrowserFixtures.playwrightChromiumPath), .chromium)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/Applications/Microsoft Edge Beta.app/Contents/MacOS/Microsoft Edge Beta"), .edge)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"), .brave)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/Applications/Firefox.app/Contents/MacOS/firefox"), .firefox)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/c/ms-playwright/firefox-1465/firefox/Nightly.app/Contents/MacOS/firefox"), .firefox)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/Applications/Safari.app/Contents/MacOS/Safari"), .safari)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/c/ms-playwright/webkit-2035/Playwright.app/Contents/MacOS/Playwright"), .webkit)
        XCTAssertEqual(BrowserCatalog.family(forExecutable: "/c/chrome-headless-shell/mac_arm-131/chrome-headless-shell-mac-arm64/chrome-headless-shell"), .chromeForTesting)
        XCTAssertNil(BrowserCatalog.family(forExecutable: ""))
    }

    // MARK: Automation tools

    func testPlaywrightChromiumIsEligibleAutomation() {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(), activity: BrowserFixtures.activity())
        XCTAssertEqual(result.candidates.count, 1)
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.family, .chromium)
        XCTAssertEqual(c.verdict, .automation)
        XCTAssertTrue(c.isEligible)
        XCTAssertEqual(c.tool, .playwright)
        XCTAssertEqual(c.profilePath, "/var/folders/xx/T/playwright_chromiumdev_profile-abc")
        XCTAssertEqual(c.helperPIDs, [5001])
        let codes = Set(c.signals.map { $0.code })
        XCTAssertTrue(codes.isSuperset(of: [.enableAutomationFlag, .remoteDebuggingPipe, .temporaryProfile, .testingBinary]))
        XCTAssertEqual(c.fingerprint, BrowserFingerprint.make(executablePath: c.executablePath,
                                                              arguments: BrowserFixtures.playwrightTree()[1].arguments,
                                                              startTime: BrowserFixtures.t0))
    }

    func testPuppeteerHeadlessEligibleWithoutWindowsOrCoverage() {
        let path = BrowserFixtures.home + "/.cache/puppeteer/chrome/mac_arm-131.0.6778.85/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"
        let procs = [BrowserFixtures.proc(6000, 5990, path, ["--headless=new", "--enable-automation", "--remote-debugging-port=0",
                                                             "--user-data-dir=/var/folders/xx/T/puppeteer_dev_chrome_profile-XyZ"])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity(coverage: 0))
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.family, .chromeForTesting)
        XCTAssertEqual(c.verdict, .automation)
        XCTAssertTrue(c.isHeadless)
        XCTAssertEqual(c.visibleWindowCount, 0)
        XCTAssertTrue(c.isEligible)
        XCTAssertEqual(c.tool, .puppeteer)
    }

    func testChromedriverParentedChromeIsSelenium() {
        let procs = [
            BrowserFixtures.proc(400, 1, "/usr/bin/python3", ["tests.py"]),
            BrowserFixtures.proc(500, 400, "/usr/local/bin/chromedriver", ["--port=9515"]),
            BrowserFixtures.proc(510, 500, BrowserFixtures.chromePath,
                                 ["--enable-automation", "--remote-debugging-port=0", "--no-first-run",
                                  "--user-data-dir=/var/folders/xx/T/.com.google.Chrome.Ab12/scoped_dir500_1234"]),
        ]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.verdict, .automation)
        XCTAssertTrue(c.isEligible)
        XCTAssertEqual(c.tool, .selenium)
        XCTAssertTrue(c.signals.contains { $0.code == .driverParent && $0.strength == .strong })
    }

    func testGeckodriverFirefoxMarionetteIsAutomation() {
        let procs = [
            BrowserFixtures.proc(600, 1, "/opt/homebrew/bin/geckodriver", ["--port", "4444"]),
            BrowserFixtures.proc(610, 600, "/Applications/Firefox.app/Contents/MacOS/firefox",
                                 ["--marionette", "-no-remote", "-profile", "/var/folders/xx/T/rust_mozprofileAbCdE"]),
            BrowserFixtures.proc(611, 610, "/Applications/Firefox.app/Contents/MacOS/plugin-container.app/Contents/MacOS/plugin-container",
                                 ["-isForBrowser", "-contentproc", "tab"]),
        ]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        XCTAssertEqual(result.candidates.count, 1)
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.family, .firefox)
        XCTAssertEqual(c.verdict, .automation)
        XCTAssertTrue(c.isEligible)
        XCTAssertEqual(c.profilePath, "/var/folders/xx/T/rust_mozprofileAbCdE")
        XCTAssertEqual(c.helperPIDs, [611])
        XCTAssertTrue(c.signals.contains { $0.code == .marionette })
    }

    // MARK: Ambiguous / personal

    func testRemoteDebuggingPortOnlyWithDefaultProfileIsAmbiguous() {
        let procs = [BrowserFixtures.proc(700, 1, BrowserFixtures.chromePath, ["--remote-debugging-port=9222"])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.verdict, .ambiguous)
        XCTAssertEqual(c.protection?.code, .ambiguousAutomation)
        XCTAssertFalse(c.isEligible)
    }

    func testEnableAutomationWithRealProfileIsAmbiguous() {
        let procs = [BrowserFixtures.proc(710, 1, BrowserFixtures.chromePath,
                                          ["--enable-automation",
                                           "--user-data-dir=" + BrowserFixtures.home + "/Library/Application Support/Google/Chrome"])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.verdict, .ambiguous)
        XCTAssertEqual(c.protection?.code, .ambiguousAutomation)
        XCTAssertFalse(c.isEligible)
    }

    func testTemporaryProfileAloneIsAmbiguous() {
        let procs = [BrowserFixtures.proc(720, 1, BrowserFixtures.chromePath, ["--user-data-dir=/tmp/test-profile"])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        XCTAssertEqual(result.candidates.first?.verdict, .ambiguous)
        XCTAssertFalse(result.candidates.first?.isEligible ?? true)
    }

    func testProfileDirectoryFlagIsNotMistakenForProfile() {
        let procs = [BrowserFixtures.proc(730, 1, BrowserFixtures.chromePath, ["--profile-directory=Profile 1"])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        XCTAssertNil(result.candidates.first?.profilePath)
        XCTAssertEqual(result.candidates.first?.verdict, .personal)
    }

    // MARK: Activity protection

    func testFrontmostAutomationIsActivelyUsed() {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(),
                                         activity: BrowserFixtures.activity(frontmost: 5000))
        XCTAssertEqual(result.candidates.first?.verdict, .automation)
        XCTAssertEqual(result.candidates.first?.protection?.code, .activelyUsed)
        XCTAssertFalse(result.candidates.first?.isEligible ?? true)
    }

    func testRecentlyActiveAutomationIsProtected() {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(),
                                         activity: BrowserFixtures.activity(recent: [5001]))
        XCTAssertEqual(result.candidates.first?.protection?.code, .recentlyActive)
        XCTAssertFalse(result.candidates.first?.isEligible ?? true)
    }

    func testVisibleWindowsWithShortCoverageAreActivityUnknown() {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(),
                                         activity: BrowserFixtures.activity(coverage: 60, windows: [5000: 2]))
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.visibleWindowCount, 2)
        XCTAssertEqual(c.protection?.code, .activityUnknown)
        XCTAssertEqual(c.protection?.detail, "observed 60s")
        XCTAssertFalse(c.isEligible)
    }

    func testVisibleWindowsWithFullCoverageAreEligible() {
        let result = classifier.classify(processes: BrowserFixtures.playwrightTree(),
                                         activity: BrowserFixtures.activity(coverage: 600, windows: [5000: 2]))
        XCTAssertTrue(result.candidates.first?.isEligible ?? false)
    }

    // MARK: Safari

    func testSafaridriverMakesSafariInfoOnly() {
        let procs = [
            BrowserFixtures.proc(800, 1, "/Applications/Safari.app/Contents/MacOS/Safari", []),
            BrowserFixtures.proc(810, 1, "/usr/bin/safaridriver", ["--port", "4445"]),
        ]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        guard let c = result.candidates.first else { return XCTFail("no candidate") }
        XCTAssertEqual(c.family, .safari)
        XCTAssertEqual(c.verdict, .ambiguous)
        XCTAssertEqual(c.protection?.code, .safariInfoOnly)
        XCTAssertFalse(c.isEligible)
        XCTAssertTrue(result.notices.contains { $0.code == .safariAutomationDetected })
    }

    func testSafariWithoutDriverIsPersonal() {
        let procs = [BrowserFixtures.proc(800, 1, "/Applications/Safari.app/Contents/MacOS/Safari", [])]
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        XCTAssertEqual(result.candidates.first?.verdict, .personal)
        XCTAssertEqual(result.candidates.first?.protection?.code, .personalBrowser)
        XCTAssertTrue(result.notices.isEmpty)
    }

    // MARK: Ordering, detector, fingerprint

    func testEligibleSortedFirst() {
        let procs = BrowserFixtures.personalChromeTree() + BrowserFixtures.playwrightTree()
        let result = classifier.classify(processes: procs, activity: BrowserFixtures.activity())
        XCTAssertEqual(result.candidates.count, 2)
        XCTAssertTrue(result.candidates[0].isEligible)
        XCTAssertEqual(result.candidates[0].rootPID, 5000)
        XCTAssertEqual(result.candidates[1].rootPID, 1332)
    }

    func testDetectorReportsListingFailureAsNotice() {
        let detector = BrowserDetector(lister: BrowserTestFakeLister(processes: [], shouldThrow: true),
                                       activity: BrowserTestFakeActivity(state: BrowserFixtures.activity()),
                                       classifier: classifier)
        let result = detector.detect()
        XCTAssertTrue(result.candidates.isEmpty)
        XCTAssertTrue(result.notices.contains { $0.code == .processInfoPartiallyUnavailable })
    }

    func testFingerprintDependsOnStartTimeAndArguments() {
        let a = BrowserFingerprint.make(executablePath: "/a", arguments: ["x"], startTime: BrowserFixtures.t0)
        let b = BrowserFingerprint.make(executablePath: "/a", arguments: ["x"], startTime: BrowserFixtures.t0)
        let c = BrowserFingerprint.make(executablePath: "/a", arguments: ["x"], startTime: BrowserFixtures.t0.addingTimeInterval(1))
        let d = BrowserFingerprint.make(executablePath: "/a", arguments: ["y"], startTime: BrowserFixtures.t0)
        XCTAssertEqual(a, b)
        XCTAssertEqual(a.count, 64)
        XCTAssertNotEqual(a, c)
        XCTAssertNotEqual(a, d)
    }

    func testProcArgsParsing() {
        var bytes: [UInt8] = [3, 0, 0, 0]
        let zero: [UInt8] = [0]
        bytes.append(contentsOf: Array("/bin/exe".utf8))
        bytes.append(contentsOf: [0, 0, 0, 0] as [UInt8])
        for part in ["exe", "--a", "b c", "ENV=1"] {
            bytes.append(contentsOf: Array(part.utf8))
            bytes.append(contentsOf: zero)
        }
        let parsed = SystemProcessLister.parseProcArgs(bytes)
        XCTAssertEqual(parsed?.executablePath, "/bin/exe")
        XCTAssertEqual(parsed?.arguments ?? [], ["--a", "b c"])
        XCTAssertNil(SystemProcessLister.parseProcArgs([1, 0]))
    }
}
