import Foundation
#if canImport(AppKit)
import AppKit
import CoreGraphics

/// Observes app activations (NSWorkspace) and on-screen window counts (CGWindowList, owner PID
/// only, no window names/titles read). Used to protect browser windows the user is working in.
public final class WorkspaceActivityMonitor: ActivityProviding, @unchecked Sendable {
    private let selfPID: Int32
    private let clock: ClockProviding
    private let lock = NSLock()

    // Guarded by `lock`.
    private var startDate: Date?
    private var activations: [Int32: Date] = [:]
    private var currentFrontmostPID: Int32?
    private var lastExternalFrontmostPID: Int32?
    private var observer: NSObjectProtocol?

    public init(selfPID: Int32 = getpid(), clock: ClockProviding = SystemClock()) {
        self.selfPID = selfPID
        self.clock = clock
    }

    deinit {
        if let observer = observer {
            NSWorkspace.shared.notificationCenter.removeObserver(observer)
        }
    }

    /// Must be called on the main thread. Idempotent.
    @MainActor
    public func start() {
        lock.lock()
        let alreadyStarted: Bool = startDate != nil
        if !alreadyStarted { startDate = clock.now() }
        lock.unlock()
        if alreadyStarted { return }

        if let front = NSWorkspace.shared.frontmostApplication {
            recordActivation(pid: front.processIdentifier)
        }

        let token: NSObjectProtocol = NSWorkspace.shared.notificationCenter.addObserver(
            forName: NSWorkspace.didActivateApplicationNotification, object: nil, queue: nil
        ) { [weak self] (note: Notification) in
            guard let app = note.userInfo?[NSWorkspace.applicationUserInfoKey] as? NSRunningApplication else { return }
            self?.recordActivation(pid: app.processIdentifier)
        }
        lock.lock()
        observer = token
        lock.unlock()
    }

    private func recordActivation(pid: Int32) {
        guard pid > 0 else { return }
        let now: Date = clock.now()
        lock.lock()
        currentFrontmostPID = pid
        if pid != selfPID {
            lastExternalFrontmostPID = pid
            activations[pid] = now
        }
        // Prune old entries.
        let cutoff: Date = now.addingTimeInterval(-CleanupPolicy.recentActivityWindow * 2)
        activations = activations.filter { $0.value >= cutoff }
        lock.unlock()
    }

    public func currentActivity() -> ActivityState {
        let now: Date = clock.now()
        lock.lock()
        let front: Int32? = currentFrontmostPID
        let lastExternal: Int32? = lastExternalFrontmostPID
        let acts: [Int32: Date] = activations
        let started: Date? = startDate
        lock.unlock()

        let frontmost: Int32?
        if let f = front, f != selfPID {
            frontmost = f
        } else {
            frontmost = lastExternal
        }

        var recent: Set<Int32> = []
        for (pid, date) in acts where now.timeIntervalSince(date) <= CleanupPolicy.recentActivityWindow {
            recent.insert(pid)
        }
        if let f = frontmost { recent.insert(f) }

        let coverage: TimeInterval = started.map { max(0, now.timeIntervalSince($0)) } ?? 0

        return ActivityState(frontmostPID: frontmost, recentlyActivePIDs: recent,
                             observationCoverage: coverage, onscreenWindowCounts: WorkspaceActivityMonitor.windowCounts())
    }

    /// PID → number of on-screen windows in the normal layer (0). Reads kCGWindowOwnerPID only.
    static func windowCounts() -> [Int32: Int] {
        let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
        guard let info = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] else {
            return [:]
        }
        var counts: [Int32: Int] = [:]
        let layerKey: String = kCGWindowLayer as String
        let ownerKey: String = kCGWindowOwnerPID as String
        for entry in info {
            guard let layer = entry[layerKey] as? NSNumber, layer.intValue == 0 else { continue }
            guard let owner = entry[ownerKey] as? NSNumber else { continue }
            let pid: Int32 = owner.int32Value
            counts[pid, default: 0] += 1
        }
        return counts
    }
}
#endif
