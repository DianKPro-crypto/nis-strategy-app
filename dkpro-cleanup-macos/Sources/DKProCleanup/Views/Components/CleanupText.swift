import CleanupCore
import Foundation

// Human-readable, localized wording for every machine code of the shared contract.
// Every SkipCode / AutomationSignalCode / ScanNoticeCode has an explicit case (no `default:`),
// so adding a code to the contract is a compile error here rather than a silent blank.

/// Count-aware localized string. Looks up "<base>.one" or "<base>.other" and formats it with `count`.
/// French treats 0 as singular ("0 fichier"), English as plural ("0 files"): driven by the
/// "plural.zeroIsSingular" key of each Localizable.strings.
func LCount(_ base: String, _ count: Int) -> String {
    let zeroIsSingular: Bool = L("plural.zeroIsSingular") == "1"
    let singular: Bool = count == 1 || (count == 0 && zeroIsSingular)
    return L(base + (singular ? ".one" : ".other"), count)
}

enum CleanupText {

    // MARK: Browsers

    static func family(_ family: BrowserFamily) -> String {
        switch family {
        case .chrome: return "Google Chrome"
        case .chromeForTesting: return "Chrome for Testing"
        case .chromium: return "Chromium"
        case .edge: return "Microsoft Edge"
        case .brave: return "Brave"
        case .firefox: return "Firefox"
        case .safari: return "Safari"
        case .webkit: return "WebKit"
        case .other: return L("browser.family.other")
        }
    }

    static func tool(_ tool: AutomationTool) -> String {
        switch tool {
        case .playwright: return "Playwright"
        case .puppeteer: return "Puppeteer"
        case .selenium: return "Selenium"
        case .webDriver: return "WebDriver"
        case .devToolsProtocol: return L("browser.tool.devTools")
        case .unknown: return L("browser.tool.unknown")
        }
    }

    /// "Chromium · Playwright"
    static func browserTitle(_ candidate: BrowserCandidate) -> String {
        if candidate.verdict == .personal && candidate.tool == .unknown {
            return family(candidate.family)
        }
        return family(candidate.family) + " · " + tool(candidate.tool)
    }

    /// "PID 12345 · lancé il y a 2 h"
    static func browserIdentifier(_ candidate: BrowserCandidate, now: Date = Date()) -> String {
        let reference: Date = max(now, candidate.startTime)
        let relative: String = relativeFormatter.localizedString(for: candidate.startTime, relativeTo: reference)
        return L("browser.identifier", Int(candidate.rootPID), relative)
    }

    static func windowsBadge(_ candidate: BrowserCandidate) -> String {
        if candidate.isHeadless { return L("browser.headless") }
        return LCount("browser.visibleWindows", max(0, candidate.visibleWindowCount))
    }

    static func signal(_ code: AutomationSignalCode) -> String {
        switch code {
        case .enableAutomationFlag: return L("signal.enableAutomationFlag")
        case .remoteDebuggingPipe: return L("signal.remoteDebuggingPipe")
        case .remoteDebuggingPort: return L("signal.remoteDebuggingPort")
        case .temporaryProfile: return L("signal.temporaryProfile")
        case .testingBinary: return L("signal.testingBinary")
        case .driverParent: return L("signal.driverParent")
        case .marionette: return L("signal.marionette")
        case .playwrightJuggler: return L("signal.playwrightJuggler")
        case .headless: return L("signal.headless")
        }
    }

    /// Unique, ordered list of human-readable signals (strong first).
    static func signals(_ signals: [AutomationSignal]) -> [String] {
        var seen: Set<AutomationSignalCode> = []
        var output: [String] = []
        let ordered: [AutomationSignal] = signals.filter { $0.strength == .strong }
            + signals.filter { $0.strength == .weak }
        for item in ordered where !seen.contains(item.code) {
            seen.insert(item.code)
            output.append(signal(item.code))
        }
        return output
    }

    /// Technical detail for the tooltip (not localized, as produced by the classifier).
    static func signalDetails(_ signals: [AutomationSignal]) -> String {
        return signals.map { (signal: AutomationSignal) -> String in
            signal.code.rawValue + (signal.detail.isEmpty ? "" : " — " + signal.detail)
        }.joined(separator: "\n")
    }

    /// Why a browser instance is protected (never nil: falls back on the verdict).
    static func protectionReason(_ candidate: BrowserCandidate) -> String {
        if let reason: SkipReason = candidate.protection {
            return skip(reason.code)
        }
        switch candidate.verdict {
        case .personal: return skip(.personalBrowser)
        case .ambiguous: return skip(.ambiguousAutomation)
        case .automation: return skip(.notSupported)
        }
    }

    // MARK: Skip reasons

    static func skip(_ code: SkipCode) -> String {
        switch code {
        case .tooRecent: return L("skip.tooRecent")
        case .symlink: return L("skip.symlink")
        case .unsupportedFileType: return L("skip.unsupportedFileType")
        case .notOwnedByUser: return L("skip.notOwnedByUser")
        case .openByProcess: return L("skip.openByProcess")
        case .protectedFlag: return L("skip.protectedFlag")
        case .outsideAuthorizedRoot: return L("skip.outsideAuthorizedRoot")
        case .unreadable: return L("skip.unreadable")
        case .directoryHasIneligibleContent: return L("skip.directoryHasIneligibleContent")
        case .crossesDevice: return L("skip.crossesDevice")
        case .changedSinceScan: return L("skip.changedSinceScan")
        case .rootNotAuthorized: return L("skip.rootNotAuthorized")
        case .personalBrowser: return L("skip.personalBrowser")
        case .ambiguousAutomation: return L("skip.ambiguousAutomation")
        case .activelyUsed: return L("skip.activelyUsed")
        case .recentlyActive: return L("skip.recentlyActive")
        case .activityUnknown: return L("skip.activityUnknown")
        case .safariInfoOnly: return L("skip.safariInfoOnly")
        case .notSupported: return L("skip.notSupported")
        case .deselectedByUser: return L("skip.deselectedByUser")
        case .cancelled: return L("skip.cancelled")
        }
    }

    static func skipIcon(_ code: SkipCode) -> String {
        switch code {
        case .tooRecent: return "clock"
        case .symlink: return "link"
        case .unsupportedFileType: return "cable.connector"
        case .notOwnedByUser: return "person.crop.circle.badge.questionmark"
        case .openByProcess: return "doc.badge.gearshape"
        case .protectedFlag: return "lock"
        case .outsideAuthorizedRoot, .rootNotAuthorized, .crossesDevice: return "folder.badge.minus"
        case .unreadable: return "questionmark.folder"
        case .directoryHasIneligibleContent: return "folder"
        case .changedSinceScan: return "arrow.triangle.2.circlepath"
        case .personalBrowser: return "person.crop.circle"
        case .ambiguousAutomation: return "questionmark.circle"
        case .activelyUsed: return "macwindow.on.rectangle"
        case .recentlyActive: return "hand.tap"
        case .activityUnknown: return "hourglass"
        case .safariInfoOnly: return "safari"
        case .notSupported: return "nosign"
        case .deselectedByUser: return "square"
        case .cancelled: return "stop.circle"
        }
    }

    // MARK: Notices

    static func notice(_ code: ScanNoticeCode) -> String {
        switch code {
        case .safariAutomationDetected: return L("notice.safariAutomationDetected")
        case .agentControlledPersonalBrowser: return L("notice.agentControlledPersonalBrowser")
        case .processInfoPartiallyUnavailable: return L("notice.processInfoPartiallyUnavailable")
        case .tempRootRejected: return L("notice.tempRootRejected")
        }
    }

    static func noticeIcon(_ code: ScanNoticeCode) -> String {
        switch code {
        case .safariAutomationDetected: return "safari"
        case .agentControlledPersonalBrowser: return "person.badge.shield.checkmark"
        case .processInfoPartiallyUnavailable: return "info.circle"
        case .tempRootRejected: return "folder.badge.minus"
        }
    }

    // MARK: Temp items

    /// Whole days of inactivity, from max(mtime, ctime) to `reference` (never negative).
    static func inactiveDays(_ item: TempItemCandidate, reference: Date) -> Int {
        let seconds: TimeInterval = reference.timeIntervalSince(item.effectiveDate)
        guard seconds.isFinite, seconds > 0 else { return 0 }
        return Int((seconds / 86_400).rounded(.down))
    }

    /// Path shortened with "~" when it lives in the home folder (full path stays in the tooltip).
    static func abbreviatedPath(_ path: String) -> String {
        return (path as NSString).abbreviatingWithTildeInPath
    }

    // Formatters are costly to create: cached once (rows are rendered by the thousand).
    private static let mediumFormatter: DateFormatter = {
        let formatter = DateFormatter()
        formatter.locale = Locale.current
        formatter.dateStyle = .medium
        formatter.timeStyle = .short
        return formatter
    }()

    private static let relativeFormatter: RelativeDateTimeFormatter = {
        let formatter = RelativeDateTimeFormatter()
        formatter.locale = Locale.current
        formatter.unitsStyle = .short
        formatter.dateTimeStyle = .numeric
        return formatter
    }()

    static func mediumDateTime(_ date: Date) -> String {
        return mediumFormatter.string(from: date)
    }

    static func longDateShortTime(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale.current
        formatter.dateStyle = .long
        formatter.timeStyle = .short
        return formatter.string(from: date)
    }
}
