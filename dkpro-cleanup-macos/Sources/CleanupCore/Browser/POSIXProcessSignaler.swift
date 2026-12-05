import Foundation
#if canImport(Darwin)
import Darwin
#endif

/// Polite termination with SIGTERM. There is deliberately no SIGKILL path anywhere.
public struct POSIXProcessSignaler: ProcessSignaling {
    public init() {}

    public func requestTermination(pid: Int32) -> Bool {
        // Never pid 0 / -1 (process groups), never launchd, never ourselves.
        guard pid > 1, pid != getpid() else { return false }
        return kill(pid, SIGTERM) == 0
    }

    public func isAlive(pid: Int32) -> Bool {
        guard pid > 0 else { return false }
        if kill(pid, 0) == 0 { return true }
        return errno == EPERM
    }
}
