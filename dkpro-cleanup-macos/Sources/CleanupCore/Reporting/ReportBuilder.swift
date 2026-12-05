import Foundation

/// Builds the end-of-cleanup report from what actually happened (never from what was planned).
public enum ReportBuilder {
    public static func build(scan: ScanResult, plan: CleanupPlan, summary: ExecutionSummary,
                             disk: DiskSnapshot, memory: MemorySnapshot) -> CleanupReport {
        var freedBytes: Int64 = 0
        var tempFilesDeleted: Int = 0
        var tempItemsDeleted: Int = 0
        var browsersClosed: Int = 0
        var browsersNotResponding: Int = 0
        var skippedCount: Int = 0
        var failures: [String] = []

        for result in summary.results {
            switch result.outcome {
            case .deleted(let bytes, let files):
                freedBytes = saturatingAdd(freedBytes, max(0, bytes))
                tempFilesDeleted += max(0, files)
                if result.category == .tempFile { tempItemsDeleted += 1 }
            case .partiallyDeleted(let bytes, let files, _):
                freedBytes = saturatingAdd(freedBytes, max(0, bytes))
                tempFilesDeleted += max(0, files)
            case .closed:
                browsersClosed += 1
            case .notResponding:
                browsersNotResponding += 1
            case .skipped:
                skippedCount += 1
            case .failed(let message):
                skippedCount += 1
                failures.append(message)
            }
        }

        let protectedCount: Int = scan.temp.skipped.count + scan.protectedBrowsers.count
        let deselectedTemp: Int = max(0, scan.temp.candidates.count - plan.selectedTemp.count)
        let deselectedBrowsers: Int = max(0, scan.eligibleBrowsers.count - plan.selectedBrowsers.count)
        let duration: TimeInterval = max(0, summary.finishedAt.timeIntervalSince(scan.startedAt))

        return CleanupReport(date: summary.finishedAt,
                             duration: duration,
                             freedBytes: freedBytes,
                             disk: disk,
                             memory: memory,
                             tempFilesDeleted: tempFilesDeleted,
                             tempItemsDeleted: tempItemsDeleted,
                             browsersClosed: browsersClosed,
                             browsersNotResponding: browsersNotResponding,
                             skippedCount: skippedCount,
                             protectedCount: protectedCount,
                             deselectedCount: deselectedTemp + deselectedBrowsers,
                             failures: failures,
                             wasCancelled: summary.wasCancelled,
                             results: summary.results)
    }

    private static func saturatingAdd(_ a: Int64, _ b: Int64) -> Int64 {
        let (sum, overflow) = a.addingReportingOverflow(b)
        return overflow ? Int64.max : sum
    }
}
