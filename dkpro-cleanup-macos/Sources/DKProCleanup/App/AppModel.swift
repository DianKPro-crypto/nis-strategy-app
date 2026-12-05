import AppKit
import CleanupCore
import Foundation
import UniformTypeIdentifiers

// AppModel — the single source of truth of the app shell.
//
// For the Review / Report / History screen authors, everything you may call (all on the main actor):
//
//   State (read):      phase, selectedTempIDs, selectedBrowserIDs (read/write), disk, diskUnavailable,
//                      memory, history, lastReport, isStopping, isHistoryPresented (read/write),
//                      errorMessage (read/write, shown as an alert by RootView)
//   Scan:              startScan(), cancelScan()
//   Review selection:  isTempSelected(_:), toggleTemp(_:), isBrowserSelected(_:), toggleBrowser(_:),
//                      setAllTemp(_:in:), setAllBrowsers(_:in:), selectedTempCount(in:),
//                      selectedBrowserCount(in:), selectedBytes(in:), canConfirm(scan:)
//   Execution:         confirmCleanup()   ← the ONLY entry point that acts on the system
//                      cancelExecution()  (remaining items are marked skipped by the executor)
//   Navigation:        backToDashboard(), showHistory(), hideHistory()
//   Reports:           exportReport(_:format:) (save panel; .pdf / .json / .csv), jsonData(for:), csvString(for:)
//   History:           reloadHistory(), clearHistory()
//   Metrics:           refreshMetrics(), startMetricsTimer()
//
// Safety: nothing destructive happens anywhere in this class except inside confirmCleanup(),
// which builds the CleanupPlan from the explicit selection of the review screen and hands it to
// CleanupExecutor (which re-validates every item from scratch).

enum ReportExportFormat: String, CaseIterable, Identifiable {
    case pdf
    case json
    case csv

    var id: String { rawValue }

    var contentType: UTType {
        switch self {
        case .pdf: return .pdf
        case .json: return .json
        case .csv: return .commaSeparatedText
        }
    }

    var fileExtension: String { rawValue }
}

@MainActor
final class AppModel: ObservableObject {

    enum Phase {
        case idle
        case scanning
        case review(ScanResult)
        case executing(ExecutionProgress)
        case report(CleanupReport)
        case failed(String)

        /// Stable key for transitions / animations (ScanResult is not Equatable).
        var key: String {
            switch self {
            case .idle: return "idle"
            case .scanning: return "scanning"
            case .review: return "review"
            case .executing: return "executing"
            case .report: return "report"
            case .failed: return "failed"
            }
        }
    }

    // MARK: Published state

    @Published private(set) var phase: Phase = .idle
    @Published var selectedTempIDs: Set<String> = []
    @Published var selectedBrowserIDs: Set<String> = []

    @Published private(set) var disk: DiskSnapshot?
    @Published private(set) var diskUnavailable: Bool = false
    @Published private(set) var memory: MemorySnapshot?
    @Published private(set) var history: [CleanupReport] = []

    /// True once the user pressed Stop during execution.
    @Published private(set) var isStopping: Bool = false
    @Published var isHistoryPresented: Bool = false
    @Published var errorMessage: String?

    var lastReport: CleanupReport? { history.first }

    let environment: CleanupEnvironment

    // MARK: Private

    private var scanTask: Task<Void, Never>?
    private var executionTask: Task<Void, Never>?
    private var metricsTask: Task<Void, Never>?
    private var isRefreshingMetrics: Bool = false
    /// Incremented for every scan so a late result of a cancelled scan is ignored.
    private var scanGeneration: Int = 0

    private static let metricsInterval: UInt64 = 30 * 1_000_000_000

    init(environment: CleanupEnvironment) {
        self.environment = environment
        self.history = environment.history.load()
    }

    convenience init() {
        self.init(environment: CleanupEnvironment.live())
    }

    // MARK: Scan (read-only)

    var canStartScan: Bool {
        switch phase {
        case .idle, .report, .failed: return true
        case .scanning, .review, .executing: return false
        }
    }

    func startScan() {
        guard canStartScan else { return }
        scanTask?.cancel()
        scanGeneration += 1
        let generation: Int = scanGeneration
        selectedTempIDs = []
        selectedBrowserIDs = []
        isHistoryPresented = false
        phase = .scanning

        let engine: ScanEngine = environment.scanEngine
        scanTask = Task { [weak self] in
            // ScanEngine bridges Task cancellation to the scanners itself.
            let result: ScanResult = await engine.scan()
            guard let self = self else { return }
            guard !Task.isCancelled, generation == self.scanGeneration else { return }
            guard case .scanning = self.phase else { return }
            self.applyScanResult(result)
        }
    }

    func cancelScan() {
        guard case .scanning = phase else { return }
        scanTask?.cancel()
        scanTask = nil
        scanGeneration += 1
        phase = .idle
    }

    private func applyScanResult(_ result: ScanResult) {
        // Default: every eligible item is pre-selected; the user reviews and can untick.
        selectedTempIDs = Set(result.temp.candidates.map { $0.id })
        selectedBrowserIDs = Set(result.eligibleBrowsers.map { $0.id })
        scanTask = nil
        phase = .review(result)
    }

    // MARK: Review selection helpers

    func isTempSelected(_ id: String) -> Bool { selectedTempIDs.contains(id) }

    func toggleTemp(_ id: String) {
        if selectedTempIDs.contains(id) { selectedTempIDs.remove(id) } else { selectedTempIDs.insert(id) }
    }

    func isBrowserSelected(_ id: String) -> Bool { selectedBrowserIDs.contains(id) }

    func toggleBrowser(_ id: String) {
        if selectedBrowserIDs.contains(id) { selectedBrowserIDs.remove(id) } else { selectedBrowserIDs.insert(id) }
    }

    func setAllTemp(_ selected: Bool, in scan: ScanResult) {
        selectedTempIDs = selected ? Set(scan.temp.candidates.map { $0.id }) : []
    }

    func setAllBrowsers(_ selected: Bool, in scan: ScanResult) {
        selectedBrowserIDs = selected ? Set(scan.eligibleBrowsers.map { $0.id }) : []
    }

    func selectedTempCount(in scan: ScanResult) -> Int {
        return scan.temp.candidates.reduce(0) { $0 + (selectedTempIDs.contains($1.id) ? 1 : 0) }
    }

    func selectedBrowserCount(in scan: ScanResult) -> Int {
        return scan.eligibleBrowsers.reduce(0) { $0 + (selectedBrowserIDs.contains($1.id) ? 1 : 0) }
    }

    func selectedBytes(in scan: ScanResult) -> Int64 {
        var total: Int64 = 0
        for candidate in scan.temp.candidates where selectedTempIDs.contains(candidate.id) {
            let (sum, overflow) = total.addingReportingOverflow(max(0, candidate.allocatedBytes))
            total = overflow ? Int64.max : sum
        }
        return total
    }

    func canConfirm(scan: ScanResult) -> Bool {
        return selectedTempCount(in: scan) + selectedBrowserCount(in: scan) > 0
    }

    // MARK: Execution — the only place where the system is modified

    /// Explicit user confirmation from the review screen. Builds the CleanupPlan here and only here.
    func confirmCleanup() {
        guard case .review(let scan) = phase else { return }

        // Restrict the selection to what the scan actually proposed (defense in depth;
        // the executor re-filters and every item is re-validated from scratch).
        let proposedTemp: Set<String> = Set(scan.temp.candidates.map { $0.id })
        let proposedBrowsers: Set<String> = Set(scan.eligibleBrowsers.map { $0.id })
        let plan = CleanupPlan(scan: scan,
                               selectedTempIDs: selectedTempIDs.intersection(proposedTemp),
                               selectedBrowserIDs: selectedBrowserIDs.intersection(proposedBrowsers),
                               confirmedAt: Date())
        guard !plan.isEmpty else { return }

        let total: Int = plan.selectedTemp.count + plan.selectedBrowsers.count
        isStopping = false
        phase = .executing(ExecutionProgress(completed: 0, total: total, currentLabel: ""))

        let executor: CleanupExecutor = environment.executor
        let diskProvider: DiskUsageProviding = environment.disk
        let memoryProvider: MemoryUsageProviding = environment.memory
        let historyStore: HistoryStore = environment.history

        // Progress arrives on the executor's context; hop to the main actor to publish it.
        let onProgress: @Sendable (ExecutionProgress) -> Void = { [weak self] (progress: ExecutionProgress) in
            Task { @MainActor in
                self?.updateProgress(progress)
            }
        }

        executionTask = Task { [weak self] in
            let summary: ExecutionSummary = await executor.execute(plan: plan, progress: onProgress)

            // Post-execution measurements run even if the user pressed Stop (detached: not cancelled).
            let after: MetricsResult = await Task.detached(priority: .userInitiated) { () -> MetricsResult in
                return MetricsResult.measure(disk: diskProvider, memory: memoryProvider)
            }.value

            guard let self = self else { return }
            let diskAfter: DiskSnapshot = after.disk ?? self.disk
                ?? DiskSnapshot(volumeName: "—", totalBytes: 0, availableBytes: 0)
            let report: CleanupReport = ReportBuilder.build(scan: scan, plan: plan, summary: summary,
                                                            disk: diskAfter, memory: after.memory)
            do {
                try historyStore.append(report)
            } catch {
                self.errorMessage = L("error.historySave")
            }
            self.history = historyStore.load()
            self.apply(after)
            self.executionTask = nil
            self.isStopping = false
            self.phase = .report(report)
        }
    }

    /// Stop button: items not yet processed are left untouched (marked "cancelled" by the executor).
    func cancelExecution() {
        guard case .executing = phase, !isStopping else { return }
        isStopping = true
        executionTask?.cancel()
    }

    private func updateProgress(_ progress: ExecutionProgress) {
        guard case .executing(let current) = phase else { return }
        // Hops are unstructured Tasks: ignore an update that arrives out of order.
        guard progress.completed >= current.completed else { return }
        phase = .executing(progress)
    }

    // MARK: Navigation

    func backToDashboard() {
        switch phase {
        case .executing:
            return // never abandon a running execution; use cancelExecution()
        case .scanning:
            cancelScan()
        case .idle, .review, .report, .failed:
            scanTask?.cancel()
            scanTask = nil
            selectedTempIDs = []
            selectedBrowserIDs = []
            phase = .idle
        }
        refreshMetrics()
    }

    func showHistory() {
        reloadHistory()
        isHistoryPresented = true
    }

    func hideHistory() {
        isHistoryPresented = false
    }

    // MARK: History

    func reloadHistory() {
        history = environment.history.load()
    }

    func clearHistory() {
        do {
            try environment.history.clear()
        } catch {
            errorMessage = L("error.historyClear")
        }
        reloadHistory()
    }

    // MARK: Export (local files only, chosen by the user)

    func jsonData(for report: CleanupReport) throws -> Data {
        return try ReportExporter.json(report)
    }

    func csvString(for report: CleanupReport) -> String {
        return ReportExporter.csv(report)
    }

    /// Save panel + atomic write (PDF / JSON / CSV). See ReportExportController.
    func exportReport(_ report: CleanupReport, format: ReportExportFormat) {
        do {
            try ReportExportController.exportWithSavePanel(report, format: format)
        } catch {
            errorMessage = L("error.export")
        }
    }

    /// "DKPro-Cleanup-<yyyy-MM-dd-HHmm>.<ext>"
    static func defaultFileName(for report: CleanupReport, format: ReportExportFormat) -> String {
        return ReportExportController.defaultFileName(for: report, format: format)
    }

    // MARK: Metrics (dashboard + menu bar)

    /// Refreshes disk and memory off the main thread. Coalesces overlapping calls.
    func refreshMetrics() {
        guard !isRefreshingMetrics else { return }
        isRefreshingMetrics = true
        let diskProvider: DiskUsageProviding = environment.disk
        let memoryProvider: MemoryUsageProviding = environment.memory
        Task { [weak self] in
            let result: MetricsResult = await Task.detached(priority: .utility) { () -> MetricsResult in
                return MetricsResult.measure(disk: diskProvider, memory: memoryProvider)
            }.value
            guard let self = self else { return }
            self.apply(result)
            self.isRefreshingMetrics = false
        }
    }

    /// Starts the 30 s refresh loop (idempotent).
    func startMetricsTimer() {
        guard metricsTask == nil else { return }
        metricsTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(nanoseconds: AppModel.metricsInterval)
                if Task.isCancelled { break }
                self?.refreshMetrics()
            }
        }
    }

    private func apply(_ result: MetricsResult) {
        if let snapshot: DiskSnapshot = result.disk {
            disk = snapshot
            diskUnavailable = false
        } else {
            diskUnavailable = true
        }
        memory = result.memory
    }
}

/// Sendable carrier for an off-main measurement.
struct MetricsResult: Sendable {
    let disk: DiskSnapshot?
    let memory: MemorySnapshot

    static func measure(disk: DiskUsageProviding, memory: MemoryUsageProviding) -> MetricsResult {
        let diskSnapshot: DiskSnapshot? = try? disk.snapshot()
        let memorySnapshot: MemorySnapshot = memory.snapshot(top: CleanupPolicy.topMemoryCount)
        return MetricsResult(disk: diskSnapshot, memory: memorySnapshot)
    }
}
