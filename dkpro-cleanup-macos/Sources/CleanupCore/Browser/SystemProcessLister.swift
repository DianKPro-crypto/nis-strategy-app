import Foundation
#if canImport(Darwin)
import Darwin
#endif

/// Lists the current user's processes with sysctl (KERN_PROC_UID + KERN_PROCARGS2).
/// Read-only. Never shells out (no `ps`). Excludes this app's own process.
public struct SystemProcessLister: ProcessListing {
    public init() {}

    public func snapshot() throws -> [ProcessSnapshot] {
        let kinfos: [kinfo_proc] = try SystemProcessLister.fetchKinfoProcs()
        let ownPID: Int32 = getpid()
        let argBufferSize: Int = SystemProcessLister.argumentBufferSize()
        var result: [ProcessSnapshot] = []
        result.reserveCapacity(kinfos.count)

        for kp in kinfos {
            let pid: Int32 = kp.kp_proc.p_pid
            if pid <= 0 || pid == ownPID { continue }
            let ppid: Int32 = kp.kp_eproc.e_ppid
            let uid: UInt32 = kp.kp_eproc.e_ucred.cr_uid
            let tv: timeval = kp.kp_proc.p_un.__p_starttime
            let seconds: TimeInterval = TimeInterval(tv.tv_sec) + TimeInterval(tv.tv_usec) / 1_000_000
            let start = Date(timeIntervalSince1970: seconds)

            var executablePath: String = ""
            var arguments: [String] = []
            if let parsed = SystemProcessLister.readArguments(pid: pid, bufferSize: argBufferSize) {
                executablePath = parsed.executablePath
                arguments = parsed.arguments
            }
            if executablePath.isEmpty {
                executablePath = SystemProcessLister.pathFromLibproc(pid: pid)
            }
            result.append(ProcessSnapshot(pid: pid, ppid: ppid, uid: uid, startTime: start,
                                          executablePath: executablePath, arguments: arguments))
        }
        return result
    }

    // MARK: - kinfo_proc list

    static func fetchKinfoProcs() throws -> [kinfo_proc] {
        var mib: [Int32] = [CTL_KERN, KERN_PROC, KERN_PROC_UID, Int32(bitPattern: getuid())]
        let mibCount: u_int = u_int(mib.count)
        let stride: Int = MemoryLayout<kinfo_proc>.stride

        for _ in 0..<8 {
            var size: Int = 0
            if sysctl(&mib, mibCount, nil, &size, nil, 0) != 0 {
                let err: Int32 = errno
                throw CleanupError.processListUnavailable("sysctl KERN_PROC size query failed (errno \(err))")
            }
            // Headroom: processes may appear between the size query and the fetch.
            let capacity: Int = size / stride + 64
            var procs: [kinfo_proc] = [kinfo_proc](repeating: kinfo_proc(), count: capacity)
            var length: Int = capacity * stride
            let outcome: (rc: Int32, err: Int32) = procs.withUnsafeMutableBytes { raw -> (rc: Int32, err: Int32) in
                let rc: Int32 = sysctl(&mib, mibCount, raw.baseAddress, &length, nil, 0)
                return (rc, rc == 0 ? 0 : errno)
            }
            if outcome.rc == 0 {
                let count: Int = min(capacity, length / stride)
                return Array(procs.prefix(count))
            }
            if outcome.err == ENOMEM { continue }
            throw CleanupError.processListUnavailable("sysctl KERN_PROC fetch failed (errno \(outcome.err))")
        }
        throw CleanupError.processListUnavailable("sysctl KERN_PROC kept returning ENOMEM")
    }

    // MARK: - Arguments (KERN_PROCARGS2)

    static func argumentBufferSize() -> Int {
        var mib: [Int32] = [CTL_KERN, KERN_ARGMAX]
        var argmax: Int32 = 0
        var size: Int = MemoryLayout<Int32>.size
        if sysctl(&mib, 2, &argmax, &size, nil, 0) != 0 || argmax <= 0 {
            return 1 << 20
        }
        return Int(argmax)
    }

    static func readArguments(pid: Int32, bufferSize: Int) -> (executablePath: String, arguments: [String])? {
        guard bufferSize > 0 else { return nil }
        var mib: [Int32] = [CTL_KERN, KERN_PROCARGS2, pid]
        var buffer: [UInt8] = [UInt8](repeating: 0, count: bufferSize)
        var length: Int = bufferSize
        let rc: Int32 = buffer.withUnsafeMutableBytes { raw -> Int32 in
            return sysctl(&mib, 3, raw.baseAddress, &length, nil, 0)
        }
        guard rc == 0, length > MemoryLayout<Int32>.size else { return nil }
        let used: Int = min(length, bufferSize)
        return parseProcArgs(Array(buffer[0..<used]))
    }

    /// Layout: Int32 argc | exec path NUL | NUL padding | argv[0] NUL | argv[1] NUL … | env…
    static func parseProcArgs(_ bytes: [UInt8]) -> (executablePath: String, arguments: [String])? {
        let n: Int = bytes.count
        guard n >= 4 else { return nil }
        let raw: UInt32 = UInt32(bytes[0]) | (UInt32(bytes[1]) << 8) | (UInt32(bytes[2]) << 16) | (UInt32(bytes[3]) << 24)
        let argc: Int = Int(Int32(bitPattern: raw))
        guard argc >= 0, argc < 100_000 else { return nil }

        var i: Int = 4
        let pathStart: Int = i
        while i < n && bytes[i] != 0 { i += 1 }
        let path: String = String(decoding: bytes[pathStart..<i], as: UTF8.self)
        while i < n && bytes[i] == 0 { i += 1 }

        var strings: [String] = []
        while strings.count < argc && i < n {
            let s: Int = i
            while i < n && bytes[i] != 0 { i += 1 }
            strings.append(String(decoding: bytes[s..<i], as: UTF8.self))
            i += 1
        }
        let arguments: [String] = strings.count > 1 ? Array(strings.dropFirst()) : []
        return (path, arguments)
    }

    // MARK: - Fallback path

    static func pathFromLibproc(pid: Int32) -> String {
        let capacity: Int = 4 * 4096 // PROC_PIDPATHINFO_MAXSIZE
        var buffer: [UInt8] = [UInt8](repeating: 0, count: capacity)
        let length: Int32 = buffer.withUnsafeMutableBytes { raw -> Int32 in
            return proc_pidpath(pid, raw.baseAddress, UInt32(capacity))
        }
        guard length > 0 else { return "" }
        let used: Int = min(Int(length), capacity)
        return String(decoding: buffer[0..<used], as: UTF8.self)
    }
}
