import Foundation

/// Executes a user-confirmed `CleanupPlan`.
///
/// Safety: acts ONLY on `plan.selectedBrowsers` (already restricted to eligible instances, and
/// re-filtered here) and `plan.selectedTemp`. Each item is re-validated from scratch by the
/// remover / closer. Browsers first, then temp items. Never throws.
public final class CleanupExecutor: @unchecked Sendable {
    private let remover: TempItemRemoving
    private let closer: BrowserClosing
    private let clock: ClockProviding

    public init(remover: TempItemRemoving, closer: BrowserClosing, clock: ClockProviding = SystemClock()) {
        self.remover = remover
        self.closer = closer
        self.clock = clock
    }

    public func execute(plan: CleanupPlan,
                        progress: @escaping @Sendable (ExecutionProgress) -> Void) async -> ExecutionSummary {
        let startedAt: Date = clock.now()

        // Defense in depth: re-apply eligibility and de-duplicate by id.
        var seen: Set<String> = []
        var browsers: [BrowserCandidate] = []
        for candidate in plan.selectedBrowsers where candidate.isEligible && plan.selectedBrowserIDs.contains(candidate.id) {
            if seen.insert(candidate.id).inserted { browsers.append(candidate) }
        }
        var temps: [TempItemCandidate] = []
        for candidate in plan.selectedTemp where plan.selectedTempIDs.contains(candidate.id) {
            if seen.insert(candidate.id).inserted { temps.append(candidate) }
        }

        let total: Int = browsers.count + temps.count
        var results: [ItemResult] = []
        results.reserveCapacity(total)
        var completed: Int = 0
        var cancelled: Bool = false
        let cancelledOutcome: ItemOutcome = .skipped(SkipReason(.cancelled))

        for browser in browsers {
            let label: String = Self.label(for: browser)
            if cancelled || Task.isCancelled {
                cancelled = true
                results.append(ItemResult(id: browser.id, category: .browser, label: label, outcome: cancelledOutcome))
            } else {
                let outcome: ItemOutcome = await closer.close(browser)
                results.append(ItemResult(id: browser.id, category: .browser, label: label, outcome: outcome))
            }
            completed += 1
            progress(ExecutionProgress(completed: completed, total: total, currentLabel: label))
        }

        let tempRemover: TempItemRemoving = remover
        for item in temps {
            let label: String = item.path
            if cancelled || Task.isCancelled {
                cancelled = true
                results.append(ItemResult(id: item.id, category: .tempFile, label: label, outcome: cancelledOutcome))
            } else if !Self.isInsideRoot(item) {
                // Fail-safe: never act on a path that is the root itself or escapes it.
                results.append(ItemResult(id: item.id, category: .tempFile, label: label,
                                          outcome: .skipped(SkipReason(.outsideAuthorizedRoot, detail: "executor pre-check"))))
            } else {
                let outcome: ItemOutcome = await Task.detached(priority: .userInitiated) { () -> ItemOutcome in
                    return tempRemover.remove(item)
                }.value
                results.append(ItemResult(id: item.id, category: .tempFile, label: label, outcome: outcome))
            }
            completed += 1
            progress(ExecutionProgress(completed: completed, total: total, currentLabel: label))
        }

        let finishedAt: Date = max(clock.now(), startedAt)
        return ExecutionSummary(startedAt: startedAt, finishedAt: finishedAt, results: results, wasCancelled: cancelled)
    }

    static func label(for browser: BrowserCandidate) -> String {
        let name: String = (browser.executablePath as NSString).lastPathComponent
        let display: String = name.isEmpty ? browser.family.rawValue : name
        return "\(display) (\(browser.rootPID))"
    }

    /// Purely lexical containment check (no symlink resolution, no path normalization).
    /// The remover performs the authoritative, symlink-aware re-validation.
    static func isInsideRoot(_ item: TempItemCandidate) -> Bool {
        var root: String = item.rootPath
        while root.count > 1 && root.hasSuffix("/") { root.removeLast() }
        let path: String = item.path
        guard root.hasPrefix("/"), root != "/", path.hasPrefix("/") else { return false }
        guard path.hasPrefix(root + "/") else { return false }
        let relative: Substring = path.dropFirst(root.count + 1)
        if relative.isEmpty { return false }
        for component in relative.split(separator: "/", omittingEmptySubsequences: false) {
            if component.isEmpty || component == "." || component == ".." { return false }
        }
        return true
    }
}
