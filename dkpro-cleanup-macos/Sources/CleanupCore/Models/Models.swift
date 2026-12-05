import Foundation

// MARK: - Shared contract
//
// Every type in this file is part of the contract between the scanning engine, the executor,
// the reporting layer and the SwiftUI app. Change it deliberately: all modules depend on it.
//
// Safety model in one sentence: the scan is read-only and produces *candidates*; only items the
// user explicitly selected AND that pass a fresh re-validation at execution time are acted upon.

// MARK: Policy

public enum CleanupPolicy {
    /// Temp items must be strictly older than this (seconds). Exactly 7 × 24 h is NOT eligible.
    public static let tempAgeThreshold: TimeInterval = 7 * 24 * 60 * 60
    /// A browser instance activated by the user within this window is protected.
    public static let recentActivityWindow: TimeInterval = 5 * 60
    /// Grace period after a polite SIGTERM before reporting "did not respond" (never SIGKILL).
    public static let terminationGracePeriod: TimeInterval = 5
    /// Number of cleanup reports kept in local history.
    public static let historyLimit = 50
    /// Number of programs listed in the memory section of the report.
    public static let topMemoryCount = 5
}

// MARK: Reasons an item is protected / skipped

public enum SkipCode: String, Codable, Sendable, CaseIterable {
    // Temp files
    case tooRecent                      // newest of mtime/ctime is ≤ 7 days old
    case symlink                        // symbolic links are never followed nor deleted
    case unsupportedFileType            // sockets, FIFOs, devices…
    case notOwnedByUser                 // owner uid ≠ current uid
    case openByProcess                  // a running process has it open (or the check failed)
    case protectedFlag                  // immutable / append-only / restricted flags
    case outsideAuthorizedRoot          // resolved path escapes the authorized temp root
    case unreadable                     // metadata could not be read → fail-safe skip
    case directoryHasIneligibleContent  // directory contains at least one non-eligible entry
    case crossesDevice                  // entry lives on another volume than the root
    case changedSinceScan               // re-validation at execution time failed
    case rootNotAuthorized              // temp root failed validation; nothing scanned in it
    // Browsers
    case personalBrowser                // no automation signature → user's own browser
    case ambiguousAutomation            // weak / conflicting signals → fail-safe
    case activelyUsed                   // frontmost app right now
    case recentlyActive                 // user activated it within the last 5 minutes
    case activityUnknown                // visible windows and not enough observation history
    case safariInfoOnly                 // Safari automation is reported, never acted upon
    case notSupported                   // detection not technically reliable for this case
    // Generic
    case deselectedByUser
    case cancelled
}

public struct SkipReason: Codable, Hashable, Sendable {
    public let code: SkipCode
    /// Short technical detail for the audit log (not localized). May be nil.
    public let detail: String?
    public init(_ code: SkipCode, detail: String? = nil) {
        self.code = code
        self.detail = detail
    }
}

// MARK: Temp files

public struct TempItemCandidate: Codable, Hashable, Sendable, Identifiable {
    /// Stable identifier: "temp:" + absolute path.
    public var id: String { "temp:" + path }
    public let path: String               // absolute, inside an authorized root, never via symlink
    public let rootPath: String           // the authorized root it was found in
    public let name: String
    public let isDirectory: Bool
    public let allocatedBytes: Int64      // on-disk size (sum for directories)
    public let fileCount: Int             // 1 for a file, number of regular files for a directory
    public let modificationDate: Date     // mtime (newest within a directory)
    public let statusChangeDate: Date     // ctime (newest within a directory)
    public let device: UInt64
    public let inode: UInt64
    /// Age used for the decision = now − max(mtime, ctime) at scan time.
    public let ageAtScan: TimeInterval

    public init(path: String, rootPath: String, name: String, isDirectory: Bool, allocatedBytes: Int64,
                fileCount: Int, modificationDate: Date, statusChangeDate: Date, device: UInt64,
                inode: UInt64, ageAtScan: TimeInterval) {
        self.path = path; self.rootPath = rootPath; self.name = name; self.isDirectory = isDirectory
        self.allocatedBytes = allocatedBytes; self.fileCount = fileCount
        self.modificationDate = modificationDate; self.statusChangeDate = statusChangeDate
        self.device = device; self.inode = inode; self.ageAtScan = ageAtScan
    }

    public var effectiveDate: Date { max(modificationDate, statusChangeDate) }
}

public struct SkippedTempItem: Codable, Hashable, Sendable, Identifiable {
    public var id: String { "temp-skip:" + path }
    public let path: String
    public let reason: SkipReason
    public init(path: String, reason: SkipReason) { self.path = path; self.reason = reason }
}

public struct TempScanResult: Codable, Sendable {
    public var roots: [String]
    public var candidates: [TempItemCandidate]
    public var skipped: [SkippedTempItem]
    public init(roots: [String] = [], candidates: [TempItemCandidate] = [], skipped: [SkippedTempItem] = []) {
        self.roots = roots; self.candidates = candidates; self.skipped = skipped
    }
}

// MARK: Processes & browsers

/// Read-only snapshot of a process, taken with sysctl (no shell, no `ps`).
public struct ProcessSnapshot: Codable, Hashable, Sendable {
    public let pid: Int32
    public let ppid: Int32
    public let uid: UInt32
    public let startTime: Date            // with pid, uniquely identifies the process (PID reuse guard)
    public let executablePath: String     // may be "" if unreadable
    public let arguments: [String]        // argv[1...], may be empty if unreadable

    public init(pid: Int32, ppid: Int32, uid: UInt32, startTime: Date, executablePath: String, arguments: [String]) {
        self.pid = pid; self.ppid = ppid; self.uid = uid; self.startTime = startTime
        self.executablePath = executablePath; self.arguments = arguments
    }

    public var executableName: String { (executablePath as NSString).lastPathComponent }
}

public enum BrowserFamily: String, Codable, Sendable, CaseIterable {
    case chrome, chromeForTesting, chromium, edge, brave, firefox, safari, webkit, other
}

public enum AutomationTool: String, Codable, Sendable, CaseIterable {
    case playwright, puppeteer, selenium, webDriver, devToolsProtocol, unknown
}

public enum SignalStrength: String, Codable, Sendable { case strong, weak }

public enum AutomationSignalCode: String, Codable, Sendable, CaseIterable {
    case enableAutomationFlag        // --enable-automation
    case remoteDebuggingPipe         // --remote-debugging-pipe
    case remoteDebuggingPort         // --remote-debugging-port=… (weak on its own)
    case temporaryProfile            // --user-data-dir / -profile inside a temp location
    case testingBinary               // ms-playwright, Chrome for Testing, puppeteer cache, headless shell
    case driverParent                // parent is chromedriver / msedgedriver / geckodriver
    case marionette                  // Firefox -marionette / --remote-allow-hosts style automation
    case playwrightJuggler           // Firefox/WebKit Playwright builds (-juggler, --inspector-pipe)
    case headless                    // --headless (informative; weak on its own)
}

public struct AutomationSignal: Codable, Hashable, Sendable {
    public let code: AutomationSignalCode
    public let strength: SignalStrength
    public let detail: String
    public init(code: AutomationSignalCode, strength: SignalStrength, detail: String) {
        self.code = code; self.strength = strength; self.detail = detail
    }
}

public enum BrowserVerdict: String, Codable, Sendable {
    case automation      // reliably identified as test-tool-generated → may be proposed
    case ambiguous       // some signals, not enough → protected
    case personal        // no signal → protected
}

/// One browser *instance* = a browser main process and all its helpers.
public struct BrowserCandidate: Codable, Hashable, Sendable, Identifiable {
    /// Stable identifier: "browser:<pid>:<startTime epoch>".
    public var id: String { "browser:\(rootPID):\(Int(startTime.timeIntervalSince1970))" }
    public let family: BrowserFamily
    public let tool: AutomationTool
    public let rootPID: Int32
    public let startTime: Date
    public let executablePath: String
    public let profilePath: String?          // --user-data-dir / -profile when present
    public let helperPIDs: [Int32]
    public let isHeadless: Bool
    public let visibleWindowCount: Int
    public let signals: [AutomationSignal]
    public let verdict: BrowserVerdict
    /// nil → eligible (can be proposed for closing). Non-nil → protected, with the reason.
    public let protection: SkipReason?
    /// Hash of executable path + arguments + start time, re-checked before acting.
    public let fingerprint: String

    public init(family: BrowserFamily, tool: AutomationTool, rootPID: Int32, startTime: Date, executablePath: String,
                profilePath: String?, helperPIDs: [Int32], isHeadless: Bool, visibleWindowCount: Int,
                signals: [AutomationSignal], verdict: BrowserVerdict, protection: SkipReason?, fingerprint: String) {
        self.family = family; self.tool = tool; self.rootPID = rootPID; self.startTime = startTime
        self.executablePath = executablePath; self.profilePath = profilePath; self.helperPIDs = helperPIDs
        self.isHeadless = isHeadless; self.visibleWindowCount = visibleWindowCount; self.signals = signals
        self.verdict = verdict; self.protection = protection; self.fingerprint = fingerprint
    }

    public var isEligible: Bool { protection == nil && verdict == .automation }
}

/// What the activity provider knows about user interaction, used to protect windows in use.
public struct ActivityState: Sendable {
    public let frontmostPID: Int32?
    /// PIDs of apps the user activated within `CleanupPolicy.recentActivityWindow`.
    public let recentlyActivePIDs: Set<Int32>
    /// How long activations have been observed. Below the activity window, history is incomplete.
    public let observationCoverage: TimeInterval
    /// PID → number of on-screen, normal-layer windows (CGWindowList, no titles read).
    public let onscreenWindowCounts: [Int32: Int]

    public init(frontmostPID: Int32?, recentlyActivePIDs: Set<Int32>, observationCoverage: TimeInterval,
                onscreenWindowCounts: [Int32: Int]) {
        self.frontmostPID = frontmostPID; self.recentlyActivePIDs = recentlyActivePIDs
        self.observationCoverage = observationCoverage; self.onscreenWindowCounts = onscreenWindowCounts
    }
}

// MARK: Scan

public enum ScanNoticeCode: String, Codable, Sendable {
    case safariAutomationDetected      // safaridriver running: reported only
    case agentControlledPersonalBrowser // AI/extension agents drive the personal browser: cannot be told apart
    case processInfoPartiallyUnavailable
    case tempRootRejected
}

public struct ScanNotice: Codable, Hashable, Sendable {
    public let code: ScanNoticeCode
    public let detail: String?
    public init(_ code: ScanNoticeCode, detail: String? = nil) { self.code = code; self.detail = detail }
}

public struct ScanResult: Codable, Sendable {
    public let startedAt: Date
    public let finishedAt: Date
    public let temp: TempScanResult
    public let browsers: [BrowserCandidate]   // eligible AND protected (for transparency)
    public let notices: [ScanNotice]

    public init(startedAt: Date, finishedAt: Date, temp: TempScanResult, browsers: [BrowserCandidate], notices: [ScanNotice]) {
        self.startedAt = startedAt; self.finishedAt = finishedAt; self.temp = temp
        self.browsers = browsers; self.notices = notices
    }

    public var eligibleBrowsers: [BrowserCandidate] { browsers.filter(\.isEligible) }
    public var protectedBrowsers: [BrowserCandidate] { browsers.filter { !$0.isEligible } }
    public var reclaimableBytes: Int64 { temp.candidates.reduce(0) { $0 + $1.allocatedBytes } }
}

// MARK: Plan & execution

/// The user's confirmed selection. Built only from the review screen.
public struct CleanupPlan: Sendable {
    public let scan: ScanResult
    public let selectedTempIDs: Set<String>
    public let selectedBrowserIDs: Set<String>
    public let confirmedAt: Date

    public init(scan: ScanResult, selectedTempIDs: Set<String>, selectedBrowserIDs: Set<String>, confirmedAt: Date) {
        self.scan = scan; self.selectedTempIDs = selectedTempIDs
        self.selectedBrowserIDs = selectedBrowserIDs; self.confirmedAt = confirmedAt
    }

    public var selectedTemp: [TempItemCandidate] { scan.temp.candidates.filter { selectedTempIDs.contains($0.id) } }
    public var selectedBrowsers: [BrowserCandidate] {
        scan.eligibleBrowsers.filter { selectedBrowserIDs.contains($0.id) }
    }
    public var isEmpty: Bool { selectedTemp.isEmpty && selectedBrowsers.isEmpty }
}

public enum ItemOutcome: Codable, Hashable, Sendable {
    case deleted(bytes: Int64, files: Int)
    case partiallyDeleted(bytes: Int64, files: Int, skipped: Int)
    case closed
    case notResponding               // SIGTERM sent, still alive after grace period (never force-killed)
    case skipped(SkipReason)
    case failed(String)
}

public struct ItemResult: Codable, Hashable, Sendable, Identifiable {
    public let id: String
    public let category: Category
    public let label: String          // file path or "Browser (pid)"
    public let outcome: ItemOutcome
    public enum Category: String, Codable, Sendable { case tempFile, browser }
    public init(id: String, category: Category, label: String, outcome: ItemOutcome) {
        self.id = id; self.category = category; self.label = label; self.outcome = outcome
    }
}

public struct ExecutionProgress: Sendable {
    public let completed: Int
    public let total: Int
    public let currentLabel: String
    public init(completed: Int, total: Int, currentLabel: String) {
        self.completed = completed; self.total = total; self.currentLabel = currentLabel
    }
    public var fraction: Double { total == 0 ? 1 : Double(completed) / Double(total) }
}

public struct ExecutionSummary: Codable, Sendable {
    public let startedAt: Date
    public let finishedAt: Date
    public let results: [ItemResult]
    public let wasCancelled: Bool
    public init(startedAt: Date, finishedAt: Date, results: [ItemResult], wasCancelled: Bool) {
        self.startedAt = startedAt; self.finishedAt = finishedAt; self.results = results; self.wasCancelled = wasCancelled
    }
}

// MARK: Metrics & report

public struct DiskSnapshot: Codable, Hashable, Sendable {
    public let volumeName: String
    public let totalBytes: Int64
    public let availableBytes: Int64     // "available for important usage", as Finder shows it
    public init(volumeName: String, totalBytes: Int64, availableBytes: Int64) {
        self.volumeName = volumeName; self.totalBytes = totalBytes; self.availableBytes = availableBytes
    }
    public var usedFraction: Double { totalBytes == 0 ? 0 : 1 - Double(availableBytes) / Double(totalBytes) }
}

public struct AppMemoryUsage: Codable, Hashable, Sendable, Identifiable {
    public var id: String { name + "|" + (bundlePath ?? "") }
    public let name: String              // app display name (helpers aggregated into their .app)
    public let bundlePath: String?
    public let footprintBytes: Int64     // physical footprint, like Activity Monitor "Memory"
    public let percentOfRAM: Double      // 0…100
    public let processCount: Int
    public init(name: String, bundlePath: String?, footprintBytes: Int64, percentOfRAM: Double, processCount: Int) {
        self.name = name; self.bundlePath = bundlePath; self.footprintBytes = footprintBytes
        self.percentOfRAM = percentOfRAM; self.processCount = processCount
    }
}

public struct MemorySnapshot: Codable, Hashable, Sendable {
    public let physicalMemoryBytes: Int64
    public let topApps: [AppMemoryUsage]
    /// True when some processes (other users / root) could not be measured.
    public let isPartial: Bool
    public init(physicalMemoryBytes: Int64, topApps: [AppMemoryUsage], isPartial: Bool) {
        self.physicalMemoryBytes = physicalMemoryBytes; self.topApps = topApps; self.isPartial = isPartial
    }
}

public struct CleanupReport: Codable, Hashable, Sendable, Identifiable {
    public let id: UUID
    public let date: Date                 // when cleanup finished
    public let duration: TimeInterval     // scan start → execution end
    public let freedBytes: Int64          // sum of bytes actually deleted
    public let disk: DiskSnapshot         // after cleanup
    public let memory: MemorySnapshot     // after cleanup
    public let tempFilesDeleted: Int      // regular files removed (inside directories included)
    public let tempItemsDeleted: Int      // top-level selected items fully deleted
    public let browsersClosed: Int
    public let browsersNotResponding: Int
    public let skippedCount: Int          // selected but not acted upon (changed, cancelled, failed…)
    public let protectedCount: Int        // never proposed (protected by the rules)
    public let deselectedCount: Int       // proposed, unticked by the user
    public let failures: [String]
    public let wasCancelled: Bool
    public let results: [ItemResult]      // full audit trail

    public init(id: UUID = UUID(), date: Date, duration: TimeInterval, freedBytes: Int64, disk: DiskSnapshot,
                memory: MemorySnapshot, tempFilesDeleted: Int, tempItemsDeleted: Int, browsersClosed: Int,
                browsersNotResponding: Int, skippedCount: Int, protectedCount: Int, deselectedCount: Int,
                failures: [String], wasCancelled: Bool, results: [ItemResult]) {
        self.id = id; self.date = date; self.duration = duration; self.freedBytes = freedBytes; self.disk = disk
        self.memory = memory; self.tempFilesDeleted = tempFilesDeleted; self.tempItemsDeleted = tempItemsDeleted
        self.browsersClosed = browsersClosed; self.browsersNotResponding = browsersNotResponding
        self.skippedCount = skippedCount; self.protectedCount = protectedCount; self.deselectedCount = deselectedCount
        self.failures = failures; self.wasCancelled = wasCancelled; self.results = results
    }
}

// Lets validation helpers return `Result<_, SkipReason>`.
extension SkipReason: Error {}
