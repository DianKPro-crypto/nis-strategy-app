import Foundation

/// Pure decision logic: turns a process snapshot + activity state into browser candidates.
/// Fail-safe: anything not reliably identified as test-tool automation is protected.
public struct BrowserClassifier: Sendable {
    public let homeDirectory: String

    public init(homeDirectory: String = NSHomeDirectory()) {
        self.homeDirectory = homeDirectory
    }

    public func classify(processes: [ProcessSnapshot], activity: ActivityState) -> (candidates: [BrowserCandidate], notices: [ScanNotice]) {
        var byPID: [Int32: ProcessSnapshot] = [:]
        var children: [Int32: [Int32]] = [:]
        for p in processes {
            byPID[p.pid] = p
        }
        for p in processes where p.ppid != p.pid {
            children[p.ppid, default: []].append(p.pid)
        }

        let mains: [ProcessSnapshot] = processes.filter { BrowserCatalog.isMainBrowserProcess($0) }
        let mainPIDs: Set<Int32> = Set(mains.map { $0.pid })
        let safaridriverPresent: Bool = processes.contains { $0.executableName.lowercased() == "safaridriver" }

        var candidates: [BrowserCandidate] = []
        var notices: [ScanNotice] = []
        var agentHostNames: Set<String> = []

        if safaridriverPresent {
            notices.append(ScanNotice(.safariAutomationDetected, detail: "safaridriver is running; Safari is reported only"))
        }

        for root in mains {
            guard let family = BrowserCatalog.family(forExecutable: root.executablePath) else { continue }

            // Instance = main + all descendants (stops at other browser main processes).
            let helpers: [ProcessSnapshot] = descendants(of: root.pid, children: children, byPID: byPID, stopAt: mainPIDs)
            let helperPIDs: [Int32] = helpers.map { $0.pid }.sorted()
            let instancePIDs: [Int32] = [root.pid] + helperPIDs
            let visibleWindows: Int = instancePIDs.reduce(0) { $0 + (activity.onscreenWindowCounts[$1] ?? 0) }
            let args: [String] = root.arguments
            let profile: String? = BrowserClassifier.profilePath(from: args)
            let headless: Bool = args.contains { $0.hasPrefix("--headless") || $0 == "-headless" }
            let fingerprint: String = BrowserFingerprint.make(executablePath: root.executablePath,
                                                              arguments: args, startTime: root.startTime)

            // Safari: always protected, information only.
            if family == .safari {
                let verdict: BrowserVerdict = safaridriverPresent ? .ambiguous : .personal
                let protection: SkipReason = safaridriverPresent
                    ? SkipReason(.safariInfoOnly, detail: "safaridriver running")
                    : SkipReason(.personalBrowser)
                candidates.append(BrowserCandidate(family: family, tool: .unknown, rootPID: root.pid,
                                                   startTime: root.startTime, executablePath: root.executablePath,
                                                   profilePath: profile, helperPIDs: helperPIDs, isHeadless: headless,
                                                   visibleWindowCount: visibleWindows, signals: [], verdict: verdict,
                                                   protection: protection, fingerprint: fingerprint))
                continue
            }

            let parent: ProcessSnapshot? = byPID[root.ppid]
            let grandparent: ProcessSnapshot? = parent.flatMap { byPID[$0.ppid] }
            var driverName: String? = nil
            if let p = parent, BrowserCatalog.isParentDriver(executableName: p.executableName) {
                driverName = p.executableName.lowercased()
            } else if let g = grandparent, BrowserCatalog.isParentDriver(executableName: g.executableName) {
                driverName = g.executableName.lowercased()
            }

            let testing: Bool = BrowserCatalog.isTestingBinary(root.executablePath)
            let tempProfile: Bool = profile.map { BrowserCatalog.isTemporaryProfileLocation($0) } ?? false
            let signals: [AutomationSignal] = BrowserClassifier.collectSignals(arguments: args, executablePath: root.executablePath,
                                                                        profile: profile, tempProfile: tempProfile,
                                                                        testing: testing, driverName: driverName,
                                                                        headless: headless)
            let codes: Set<AutomationSignalCode> = Set(signals.map { $0.code })
            let hasStrong: Bool = signals.contains { $0.strength == .strong }
            let tool: AutomationTool = BrowserClassifier.inferTool(executablePath: root.executablePath, profile: profile,
                                                                   codes: codes, driverName: driverName)

            // Verdict.
            let personalProfile: Bool
            if let p = profile {
                personalProfile = BrowserCatalog.isPersonalProfileLocation(p, homeDirectory: homeDirectory)
            } else {
                personalProfile = !testing
            }

            let verdict: BrowserVerdict
            var protection: SkipReason?
            if personalProfile || (!tempProfile && !testing) {
                // Real personal profile, or a custom non-temporary profile with a standard binary:
                // never closable. Any signal at all makes it "ambiguous" for transparency.
                if signals.isEmpty {
                    verdict = .personal
                    protection = SkipReason(.personalBrowser)
                } else {
                    verdict = .ambiguous
                    protection = SkipReason(.ambiguousAutomation,
                                            detail: "personal profile with signals: " + signals.map { $0.code.rawValue }.joined(separator: ","))
                }
            } else {
                if hasStrong {
                    verdict = .automation
                    protection = nil
                } else if tempProfile && (codes.contains(.remoteDebuggingPort) || codes.contains(.headless)) {
                    verdict = .automation
                    protection = nil
                } else {
                    verdict = .ambiguous
                    protection = SkipReason(.ambiguousAutomation,
                                            detail: "weak signals only: " + signals.map { $0.code.rawValue }.joined(separator: ","))
                }
            }

            // Activity protection (only for otherwise-eligible instances).
            if verdict == .automation {
                if let front = activity.frontmostPID, instancePIDs.contains(front) {
                    protection = SkipReason(.activelyUsed, detail: "frontmost pid \(front)")
                } else if let recent = instancePIDs.first(where: { activity.recentlyActivePIDs.contains($0) }) {
                    protection = SkipReason(.recentlyActive, detail: "activated pid \(recent)")
                } else if !headless && visibleWindows > 0 && activity.observationCoverage < CleanupPolicy.recentActivityWindow {
                    let seconds: Int = Int(max(0, activity.observationCoverage))
                    protection = SkipReason(.activityUnknown, detail: "observed \(seconds)s")
                }
            }

            // Agent extensions driving a personal/protected browser (native messaging hosts).
            if verdict != .automation {
                for h in helpers where h.arguments.contains(where: { $0.contains("chrome-extension://") }) {
                    let name: String = h.executableName.isEmpty ? "pid \(h.pid)" : h.executableName
                    agentHostNames.insert(name)
                }
            }

            candidates.append(BrowserCandidate(family: family, tool: tool,
                                               rootPID: root.pid, startTime: root.startTime,
                                               executablePath: root.executablePath, profilePath: profile,
                                               helperPIDs: helperPIDs, isHeadless: headless,
                                               visibleWindowCount: visibleWindows, signals: signals, verdict: verdict,
                                               protection: protection, fingerprint: fingerprint))
        }

        if !agentHostNames.isEmpty {
            notices.append(ScanNotice(.agentControlledPersonalBrowser,
                                      detail: agentHostNames.sorted().joined(separator: ", ")))
        }

        let familyOrder: [BrowserFamily] = BrowserFamily.allCases
        candidates.sort { a, b in
            if a.isEligible != b.isEligible { return a.isEligible }
            let ia: Int = familyOrder.firstIndex(of: a.family) ?? Int.max
            let ib: Int = familyOrder.firstIndex(of: b.family) ?? Int.max
            if ia != ib { return ia < ib }
            return a.rootPID < b.rootPID
        }
        return (candidates, notices)
    }

    // MARK: - Helpers

    private func descendants(of rootPID: Int32, children: [Int32: [Int32]], byPID: [Int32: ProcessSnapshot],
                             stopAt mainPIDs: Set<Int32>) -> [ProcessSnapshot] {
        var result: [ProcessSnapshot] = []
        var visited: Set<Int32> = [rootPID]
        var queue: [Int32] = children[rootPID] ?? []
        while !queue.isEmpty {
            let pid: Int32 = queue.removeFirst()
            if visited.contains(pid) { continue }
            visited.insert(pid)
            if mainPIDs.contains(pid) { continue }      // another browser instance: not ours
            guard let proc = byPID[pid] else { continue }
            result.append(proc)
            queue.append(contentsOf: children[pid] ?? [])
        }
        return result
    }

    /// Profile from --user-data-dir=, --user-data-dir <next>, -profile <next>, --profile <next>, --profile=.
    static func profilePath(from args: [String]) -> String? {
        var i: Int = 0
        while i < args.count {
            let a: String = args[i]
            if a.hasPrefix("--user-data-dir=") {
                let v: String = String(a.dropFirst("--user-data-dir=".count))
                if !v.isEmpty { return v }
            } else if a == "--user-data-dir" || a == "-profile" || a == "--profile" {
                if i + 1 < args.count, !args[i + 1].isEmpty { return args[i + 1] }
            } else if a.hasPrefix("--profile=") {
                let v: String = String(a.dropFirst("--profile=".count))
                if !v.isEmpty { return v }
            }
            i += 1
        }
        return nil
    }

    static func collectSignals(arguments args: [String], executablePath: String, profile: String?, tempProfile: Bool,
                        testing: Bool, driverName: String?, headless: Bool) -> [AutomationSignal] {
        var out: [AutomationSignal] = []
        if args.contains("--enable-automation") {
            out.append(AutomationSignal(code: .enableAutomationFlag, strength: .strong, detail: "--enable-automation"))
        }
        if args.contains(where: { $0 == "--remote-debugging-pipe" || $0.hasPrefix("--remote-debugging-pipe=") }) {
            out.append(AutomationSignal(code: .remoteDebuggingPipe, strength: .strong, detail: "--remote-debugging-pipe"))
        }
        if let port = args.first(where: { $0.hasPrefix("--remote-debugging-port") }) {
            out.append(AutomationSignal(code: .remoteDebuggingPort, strength: .weak, detail: port))
        }
        if tempProfile, let p = profile {
            out.append(AutomationSignal(code: .temporaryProfile, strength: .weak, detail: p))
        }
        if testing {
            out.append(AutomationSignal(code: .testingBinary, strength: .strong, detail: executablePath))
        }
        if let d = driverName {
            out.append(AutomationSignal(code: .driverParent, strength: .strong, detail: d))
        }
        if args.contains(where: { $0 == "-marionette" || $0 == "--marionette" }) {
            out.append(AutomationSignal(code: .marionette, strength: .strong, detail: "-marionette"))
        }
        if let j = args.first(where: { $0 == "-juggler" || $0 == "-juggler-pipe" || $0 == "--inspector-pipe" }) {
            out.append(AutomationSignal(code: .playwrightJuggler, strength: .strong, detail: j))
        }
        if headless {
            out.append(AutomationSignal(code: .headless, strength: .weak, detail: "--headless"))
        }
        return out
    }

    static func inferTool(executablePath: String, profile: String?, codes: Set<AutomationSignalCode>,
                          driverName: String?) -> AutomationTool {
        let path: String = executablePath.lowercased()
        let prof: String = (profile ?? "").lowercased()
        if path.contains("/ms-playwright/") || codes.contains(.playwrightJuggler) || prof.contains("playwright") {
            return .playwright
        }
        if path.contains("puppeteer") || prof.contains("puppeteer") {
            return .puppeteer
        }
        if let d = driverName, ["chromedriver", "geckodriver", "msedgedriver"].contains(d) {
            return .selenium
        }
        if codes.contains(.marionette) {
            return .webDriver
        }
        if codes.contains(.remoteDebuggingPort) || codes.contains(.remoteDebuggingPipe) {
            return .devToolsProtocol
        }
        return .unknown
    }
}
