import Foundation

/// Thread-safe one-shot flag used to bridge structured cancellation into detached work.
final class CancellationFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var value: Bool = false

    init() {}

    func set() {
        lock.lock()
        value = true
        lock.unlock()
    }

    var isSet: Bool {
        lock.lock()
        defer { lock.unlock() }
        return value
    }
}

/// Read-only scan: temp files and browser instances, run concurrently off the main actor.
/// Nothing in here deletes or signals anything.
public struct ScanEngine: Sendable {
    private let temp: TempScanning
    private let browsers: BrowserDetecting
    private let clock: ClockProviding

    public init(temp: TempScanning, browsers: BrowserDetecting, clock: ClockProviding = SystemClock()) {
        self.temp = temp
        self.browsers = browsers
        self.clock = clock
    }

    public func scan(isCancelled: @escaping @Sendable () -> Bool = { false }) async -> ScanResult {
        let startedAt: Date = clock.now()
        let tempScanner: TempScanning = temp
        let detector: BrowserDetecting = browsers
        let flag = CancellationFlag()
        let combinedCancel: @Sendable () -> Bool = { flag.isSet || isCancelled() }

        let merged: (TempScanResult, [BrowserCandidate], [ScanNotice]) = await withTaskCancellationHandler(
            operation: { () async -> (TempScanResult, [BrowserCandidate], [ScanNotice]) in
                let tempTask = Task.detached(priority: .userInitiated) { () -> TempScanResult in
                    return tempScanner.scan(isCancelled: combinedCancel)
                }
                let browserTask = Task.detached(priority: .userInitiated) { () -> BrowserDetectionOutput in
                    let detected = detector.detect()
                    return BrowserDetectionOutput(candidates: detected.candidates, notices: detected.notices)
                }
                let tempResult: TempScanResult = await tempTask.value
                let browserResult: BrowserDetectionOutput = await browserTask.value
                return (tempResult, browserResult.candidates, browserResult.notices)
            },
            onCancel: {
                flag.set()
            }
        )

        let tempResult: TempScanResult = merged.0
        var notices: [ScanNotice] = []
        func appendUnique(_ notice: ScanNotice) {
            if !notices.contains(notice) { notices.append(notice) }
        }
        for notice in merged.2 { appendUnique(notice) }
        for skipped in tempResult.skipped where skipped.reason.code == .rootNotAuthorized {
            appendUnique(ScanNotice(.tempRootRejected, detail: skipped.path))
        }

        let finishedAt: Date = max(clock.now(), startedAt)
        return ScanResult(startedAt: startedAt, finishedAt: finishedAt, temp: tempResult,
                          browsers: merged.1, notices: notices)
    }
}

/// Sendable carrier for the detector's tuple output.
struct BrowserDetectionOutput: Sendable {
    let candidates: [BrowserCandidate]
    let notices: [ScanNotice]
}
