import Foundation

// MARK: - System abstractions
//
// Every interaction with the operating system goes through one of these protocols so the
// decision logic can be unit-tested with deterministic fakes. Real implementations live next
// to the module that owns them (e.g. `SystemProcessLister` in Browser/, `LibprocOpenFileChecker`
// in TempScan/). Fail-safe rule for every implementation: on error, answer the value that leads
// to *not* deleting / *not* closing.

public protocol ClockProviding: Sendable {
    func now() -> Date
}

public struct SystemClock: ClockProviding {
    public init() {}
    public func now() -> Date { Date() }
}

/// Lists processes of the current user (sysctl KERN_PROC + KERN_PROCARGS2). Never shells out.
public protocol ProcessListing: Sendable {
    func snapshot() throws -> [ProcessSnapshot]
}

/// Answers whether any running process has the file open. MUST return `true` when unsure.
public protocol OpenFileChecking: Sendable {
    func isOpen(path: String) -> Bool
}

/// Frontmost app, recent activations and on-screen window counts (no window titles read).
public protocol ActivityProviding: Sendable {
    func currentActivity() -> ActivityState
}

/// Polite process termination. There is deliberately no "force kill" in this protocol.
public protocol ProcessSignaling: Sendable {
    /// Sends SIGTERM. Returns false if the signal could not be delivered.
    func requestTermination(pid: Int32) -> Bool
    func isAlive(pid: Int32) -> Bool
}

public protocol DiskUsageProviding: Sendable {
    func snapshot() throws -> DiskSnapshot
}

public protocol MemoryUsageProviding: Sendable {
    func snapshot(top count: Int) -> MemorySnapshot
}

/// Supplies the authorized temporary roots. The default implementation returns only the
/// current user's `$TMPDIR` (confstr `_CS_DARWIN_USER_TEMP_DIR`), after validation.
public protocol TempRootProviding: Sendable {
    func authorizedRoots() -> (roots: [String], rejected: [SkippedTempItem])
}

// MARK: - Module seams (engine ↔ modules)

/// Read-only scan of the authorized temp roots.
public protocol TempScanning: Sendable {
    func scan(isCancelled: @Sendable () -> Bool) -> TempScanResult
}

/// Read-only detection of browser instances. Never throws: failures become notices.
public protocol BrowserDetecting: Sendable {
    func detect() -> (candidates: [BrowserCandidate], notices: [ScanNotice])
}

/// Deletes ONE temp candidate after re-validating it from scratch. Never follows symlinks.
public protocol TempItemRemoving: Sendable {
    func remove(_ candidate: TempItemCandidate) -> ItemOutcome
}

/// Closes ONE automation browser instance after re-validating it. SIGTERM only, never SIGKILL.
public protocol BrowserClosing: Sendable {
    func close(_ candidate: BrowserCandidate) async -> ItemOutcome
}

public enum CleanupError: Error, Equatable, Sendable {
    case processListUnavailable(String)
    case diskInfoUnavailable(String)
    case notConfirmed
}
