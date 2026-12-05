import Foundation

#if canImport(AppKit)

/// Temp scanner that builds a FRESH open-file index for the authorized roots at every scan.
/// A stale index could miss a file opened since the previous scan, so it is never reused.
final class FreshIndexTempScanner: TempScanning, @unchecked Sendable {
    private let rootProvider: TempRootProviding
    private let clock: ClockProviding

    init(rootProvider: TempRootProviding, clock: ClockProviding) {
        self.rootProvider = rootProvider
        self.clock = clock
    }

    func scan(isCancelled: @Sendable () -> Bool) -> TempScanResult {
        let roots: [String] = rootProvider.authorizedRoots().roots
        let index: OpenFileIndex = OpenFileIndex.build(under: roots)
        let scanner = TempFileScanner(rootProvider: rootProvider, openFiles: index, clock: clock)
        return scanner.scan(isCancelled: isCancelled)
    }
}

/// Remover that builds the open-file index for the candidate's root right before removing.
/// The index is cached per root for at most `maxIndexAge` seconds (one removal batch).
final class FreshIndexRemover: TempItemRemoving, @unchecked Sendable {
    private struct CachedIndex {
        let index: OpenFileIndex
        let builtAt: Date
    }

    private let clock: ClockProviding
    private let maxIndexAge: TimeInterval
    private let lock = NSLock()
    private var cache: [String: CachedIndex] = [:]

    init(clock: ClockProviding, maxIndexAge: TimeInterval = 2) {
        self.clock = clock
        self.maxIndexAge = maxIndexAge
    }

    func remove(_ candidate: TempItemCandidate) -> ItemOutcome {
        let index: OpenFileIndex = freshIndex(forRoot: candidate.rootPath)
        let remover = SafeRemover(openFiles: index, clock: clock)
        return remover.remove(candidate)
    }

    private func freshIndex(forRoot root: String) -> OpenFileIndex {
        lock.lock()
        defer { lock.unlock() }
        let now: Date = clock.now()
        if let cached = cache[root] {
            let age: TimeInterval = now.timeIntervalSince(cached.builtAt)
            // Negative age (clock went backwards) also forces a rebuild.
            if age >= 0 && age <= maxIndexAge {
                return cached.index
            }
        }
        let index: OpenFileIndex = OpenFileIndex.build(under: [root])
        cache[root] = CachedIndex(index: index, builtAt: clock.now())
        return index
    }
}

/// Wiring of every live dependency. The SwiftUI shell only talks to this object.
public final class CleanupEnvironment: @unchecked Sendable {
    public let scanEngine: ScanEngine
    public let executor: CleanupExecutor
    public let disk: DiskUsageProviding
    public let memory: MemoryUsageProviding
    public let history: HistoryStore
    public let activity: WorkspaceActivityMonitor

    public init(scanEngine: ScanEngine, executor: CleanupExecutor, disk: DiskUsageProviding,
                memory: MemoryUsageProviding, history: HistoryStore, activity: WorkspaceActivityMonitor) {
        self.scanEngine = scanEngine
        self.executor = executor
        self.disk = disk
        self.memory = memory
        self.history = history
        self.activity = activity
    }

    /// Builds the production environment. Must be called on the main actor (starts the
    /// NSWorkspace activity observer).
    @MainActor
    public static func live() -> CleanupEnvironment {
        let clock: ClockProviding = SystemClock()

        let activity = WorkspaceActivityMonitor(clock: clock)
        activity.start()

        let rootProvider = UserTempRootProvider()
        let lister = SystemProcessLister()
        let classifier = BrowserClassifier()
        let signaler = POSIXProcessSignaler()

        let tempScanner = FreshIndexTempScanner(rootProvider: rootProvider, clock: clock)
        let detector = BrowserDetector(lister: lister, activity: activity, classifier: classifier)
        let engine = ScanEngine(temp: tempScanner, browsers: detector, clock: clock)

        let remover = FreshIndexRemover(clock: clock)
        let closer = BrowserCloser(lister: lister, signaler: signaler, activity: activity, classifier: classifier)
        let executor = CleanupExecutor(remover: remover, closer: closer, clock: clock)

        return CleanupEnvironment(scanEngine: engine,
                                  executor: executor,
                                  disk: SystemDiskUsageProvider(),
                                  memory: SystemMemoryUsageProvider(),
                                  history: HistoryStore(),
                                  activity: activity)
    }
}

#endif
