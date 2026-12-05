import Foundation

/// Closes ONE automation browser instance after re-validating it from scratch.
/// SIGTERM to the main process only; never SIGKILL, never force-quit.
public struct BrowserCloser: BrowserClosing {
    private let lister: ProcessListing
    private let signaler: ProcessSignaling
    private let activity: ActivityProviding
    private let classifier: BrowserClassifier
    private let gracePeriod: TimeInterval
    private let pollInterval: TimeInterval

    public init(lister: ProcessListing, signaler: ProcessSignaling, activity: ActivityProviding,
                classifier: BrowserClassifier = BrowserClassifier(),
                gracePeriod: TimeInterval = CleanupPolicy.terminationGracePeriod,
                pollInterval: TimeInterval = 0.25) {
        self.lister = lister
        self.signaler = signaler
        self.activity = activity
        self.classifier = classifier
        self.gracePeriod = max(0, gracePeriod)
        self.pollInterval = max(0.01, pollInterval)
    }

    public func close(_ candidate: BrowserCandidate) async -> ItemOutcome {
        guard candidate.isEligible else {
            return .skipped(candidate.protection ?? SkipReason(.ambiguousAutomation, detail: "not eligible"))
        }
        guard candidate.rootPID > 1 else {
            return .skipped(SkipReason(.changedSinceScan, detail: "invalid pid"))
        }

        // Fresh re-validation.
        let processes: [ProcessSnapshot]
        do {
            processes = try lister.snapshot()
        } catch {
            return .skipped(SkipReason(.changedSinceScan, detail: "process list unavailable"))
        }
        let state: ActivityState = activity.currentActivity()
        let fresh: [BrowserCandidate] = classifier.classify(processes: processes, activity: state).candidates

        guard let match = fresh.first(where: { c in
            c.rootPID == candidate.rootPID
                && abs(c.startTime.timeIntervalSince(candidate.startTime)) <= 1
                && c.fingerprint == candidate.fingerprint
        }) else {
            return .skipped(SkipReason(.changedSinceScan, detail: "process \(candidate.rootPID) not found or changed"))
        }
        if let reason = match.protection {
            return .skipped(reason)
        }
        guard match.isEligible else {
            return .skipped(SkipReason(.changedSinceScan, detail: "no longer identified as automation"))
        }

        // Polite request, main process only (helpers exit with it).
        guard signaler.requestTermination(pid: match.rootPID) else {
            return .failed("SIGTERM could not be delivered to pid \(match.rootPID)")
        }

        let deadline: Date = Date().addingTimeInterval(gracePeriod)
        while true {
            if !signaler.isAlive(pid: match.rootPID) { return .closed }
            let remaining: TimeInterval = deadline.timeIntervalSinceNow
            if remaining <= 0 || Task.isCancelled { break }
            let interval: TimeInterval = min(pollInterval, remaining)
            let nanos: UInt64 = UInt64(max(0, interval) * 1_000_000_000)
            try? await Task.sleep(nanoseconds: nanos)
        }
        return signaler.isAlive(pid: match.rootPID) ? .notResponding : .closed
    }
}
