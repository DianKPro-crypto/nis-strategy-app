import Foundation
import Darwin

// MARK: - Open-file index (libproc, read-only, no shell)
//
// Built once from the current user's processes: every vnode file descriptor path plus every
// process's current working directory, restricted to the authorized temp roots.
//
// Accepted limitations (documented, fail-safe where possible):
//  • processes of OTHER users (including root / setuid processes) cannot be inspected without
//    privileges. `$TMPDIR` is per-user (0700), so this is acceptable for the default root;
//  • files that are only memory-mapped (fd already closed) are not detected;
//  • the index is a snapshot: the executor must build a fresh one right before removing.
//
// Fail-safe: if the process list cannot be read, or a live process of the user cannot be
// inspected, the index switches to "unknown" mode and `isOpen` answers `true` for every path.

public final class OpenFileIndex: OpenFileChecking, @unchecked Sendable {
    /// False when the index could not be built reliably ("unknown" mode → everything is open).
    public let isReliable: Bool
    /// Why the index is unreliable (audit log), nil when reliable.
    public let failureReason: String?
    /// Open paths and cwds that were found under the roots.
    public let openPaths: Set<String>
    private let openPathBytes: [[UInt8]]

    public init(openPaths: Set<String>, isReliable: Bool, failureReason: String? = nil) {
        var expanded = Set<String>()
        for p in openPaths {
            for v in OpenFileIndex.variants(of: p) { expanded.insert(v) }
        }
        self.openPaths = expanded
        self.openPathBytes = expanded.map { Array($0.utf8) }
        self.isReliable = isReliable
        self.failureReason = isReliable ? nil : (failureReason ?? "unknown")
    }

    /// An index that considers every path open.
    public static func unknown(reason: String) -> OpenFileIndex {
        OpenFileIndex(openPaths: [], isReliable: false, failureReason: reason)
    }

    /// True if `path` is an open file, a process cwd, or an ancestor directory of one.
    /// Always true in unknown mode.
    public func isOpen(path: String) -> Bool {
        guard isReliable else { return true }
        let normalized = PosixFS.stripTrailingSlashes(path)
        guard normalized.hasPrefix("/") else { return true }
        for candidate in OpenFileIndex.variants(of: normalized) {
            if openPaths.contains(candidate) { return true }
            let prefix: [UInt8] = candidate == "/" ? [0x2F] : Array(candidate.utf8) + [0x2F]
            for open in openPathBytes where open.count > prefix.count && open.starts(with: prefix) {
                return true
            }
        }
        return false
    }

    /// "/var/…" and "/private/var/…" (and /tmp) name the same files; check both spellings.
    static func variants(of path: String) -> [String] {
        let p = PosixFS.stripTrailingSlashes(path)
        var result = [p]
        for (short, long) in [("/var/", "/private/var/"), ("/tmp/", "/private/tmp/"), ("/etc/", "/private/etc/")] {
            if p.hasPrefix(short) { result.append("/private" + p) }
            if p.hasPrefix(long) { result.append(String(p.dropFirst("/private".count))) }
        }
        return result
    }

    // MARK: Build

    public static func build(under roots: [String]) -> OpenFileIndex {
        let normalizedRoots: [String] = roots.map { PosixFS.stripTrailingSlashes($0) }.filter { $0.hasPrefix("/") }
        var rootVariants: [String] = []
        for r in normalizedRoots { rootVariants.append(contentsOf: variants(of: r)) }

        let uid: uid_t = getuid()
        guard let pids = listUserPIDs(uid: uid) else {
            return unknown(reason: "proc_listpids failed")
        }
        var found = Set<String>()
        for pid in pids where pid > 0 {
            switch collectPaths(pid: pid) {
            case .gone:
                continue
            case .failed(let reason):
                return unknown(reason: reason)
            case .paths(let paths):
                for p in paths {
                    for v in variants(of: p) where rootVariants.contains(where: { PosixFS.bytesEqual($0, v) || PosixFS.isStrictlyInside(v, root: $0) }) {
                        found.insert(v)
                    }
                }
            }
        }
        return OpenFileIndex(openPaths: found, isReliable: true)
    }

    private enum PidPaths {
        case gone
        case failed(String)
        case paths([String])
    }

    /// PIDs whose effective uid is `uid`. nil on failure or possible truncation.
    private static func listUserPIDs(uid: uid_t) -> [pid_t]? {
        let type = UInt32(PROC_UID_ONLY)
        let needed = proc_listpids(type, uid, nil, 0)
        guard needed > 0 else { return nil }
        let stride = MemoryLayout<pid_t>.stride
        let capacity = Int(needed) / stride + 256
        var pids = [pid_t](repeating: 0, count: capacity)
        let bufferBytes = Int32(capacity * stride)
        let got: Int32 = pids.withUnsafeMutableBytes { raw -> Int32 in
            proc_listpids(type, uid, raw.baseAddress, bufferBytes)
        }
        guard got > 0 else { return nil }
        let count = Int(got) / stride
        guard count < capacity else { return nil }   // buffer full: list may be truncated → fail-safe
        return Array(pids.prefix(count))
    }

    private static func collectPaths(pid: pid_t) -> PidPaths {
        var paths: [String] = []

        // Current working directory.
        var vpi = proc_vnodepathinfo()
        let vpiSize = Int32(MemoryLayout<proc_vnodepathinfo>.size)
        errno = 0
        let vr = proc_pidinfo(pid, PROC_PIDVNODEPATHINFO, 0, &vpi, vpiSize)
        if vr == vpiSize {
            if let cwd = pathString(vpi.pvi_cdir.vip_path) { paths.append(cwd) }
        } else {
            let e = errno
            if e == ESRCH { return .gone }
            return .failed("PROC_PIDVNODEPATHINFO failed for pid \(pid) (errno \(e))")
        }

        // File descriptors.
        let fdStride = MemoryLayout<proc_fdinfo>.stride
        errno = 0
        let needed = proc_pidinfo(pid, PROC_PIDLISTFDS, 0, nil, 0)
        if needed <= 0 {
            let e = errno
            if e == ESRCH { return .gone }
            if e == 0 { return .paths(paths) }
            return .failed("PROC_PIDLISTFDS size failed for pid \(pid) (errno \(e))")
        }
        var capacity = Int(needed) / fdStride + 32
        var fds: [proc_fdinfo] = []
        var attempts = 0
        while true {
            var buffer = [proc_fdinfo](repeating: proc_fdinfo(), count: capacity)
            let bufferBytes = Int32(capacity * fdStride)
            errno = 0
            let got: Int32 = buffer.withUnsafeMutableBytes { raw -> Int32 in
                proc_pidinfo(pid, PROC_PIDLISTFDS, 0, raw.baseAddress, bufferBytes)
            }
            if got <= 0 {
                let e = errno
                if e == ESRCH { return .gone }
                if e == 0 { fds = []; break }
                return .failed("PROC_PIDLISTFDS failed for pid \(pid) (errno \(e))")
            }
            let count = Int(got) / fdStride
            if count < capacity {
                fds = Array(buffer.prefix(count))
                break
            }
            attempts += 1
            if attempts >= 4 { return .failed("fd list of pid \(pid) keeps growing") }
            capacity *= 2
        }

        let vnodeType = UInt32(PROX_FDTYPE_VNODE)
        let infoSize = Int32(MemoryLayout<vnode_fdinfowithpath>.size)
        for fdInfo in fds where fdInfo.proc_fdtype == vnodeType {
            var info = vnode_fdinfowithpath()
            errno = 0
            let got = proc_pidfdinfo(pid, fdInfo.proc_fd, PROC_PIDFDVNODEPATHINFO, &info, infoSize)
            if got == infoSize {
                if let p = pathString(info.pvip.vip_path) { paths.append(p) }
                continue
            }
            let e = errno
            if e == ESRCH { return .gone }
            if e == EBADF || e == ENOENT { continue }   // descriptor closed in the meantime
            return .failed("PROC_PIDFDVNODEPATHINFO failed for pid \(pid) fd \(fdInfo.proc_fd) (errno \(e))")
        }
        return .paths(paths)
    }

    /// Converts a fixed-size C char array (MAXPATHLEN tuple) to a String; nil if empty.
    private static func pathString<T>(_ tuple: T) -> String? {
        let s: String = withUnsafeBytes(of: tuple) { raw -> String in
            let bytes = raw.prefix(while: { $0 != 0 })
            return String(decoding: bytes, as: UTF8.self)
        }
        return s.isEmpty ? nil : PosixFS.stripTrailingSlashes(s)
    }
}
