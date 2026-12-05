import Foundation
#if canImport(Darwin)
import Darwin

/// Physical footprint per app (Activity Monitor "Memory"), via libproc. Read-only, no shell.
/// Processes of other users / root are usually unreadable: they are skipped and `isPartial` is set.
public struct SystemMemoryUsageProvider: MemoryUsageProviding {
    public init() {}

    public func snapshot(top count: Int) -> MemorySnapshot {
        let physical: Int64 = Int64(clamping: ProcessInfo.processInfo.physicalMemory)
        let pids: [pid_t] = Self.allPIDs()
        var partial: Bool = pids.isEmpty
        var samples: [ProcessMemorySample] = []
        samples.reserveCapacity(pids.count)

        for pid in pids where pid > 0 {
            guard let path = Self.executablePath(of: pid) else { partial = true; continue }
            guard let footprint = Self.physicalFootprint(of: pid) else { partial = true; continue }
            samples.append(ProcessMemorySample(pid: pid, executablePath: path, footprintBytes: footprint))
        }

        var nameCache: [String: String?] = [:]
        let apps: [AppMemoryUsage] = MemoryAggregator.aggregate(
            samples: samples, physicalMemory: physical, top: count,
            displayName: { (bundlePath: String) -> String? in
                if let cached = nameCache[bundlePath] { return cached }
                let resolved: String? = Self.bundleDisplayName(at: bundlePath)
                nameCache[bundlePath] = resolved
                return resolved
            })
        return MemorySnapshot(physicalMemoryBytes: physical, topApps: apps, isPartial: partial)
    }

    // MARK: libproc helpers

    static func allPIDs() -> [pid_t] {
        let estimated: Int32 = proc_listallpids(nil, 0)
        guard estimated > 0 else { return [] }
        let capacity: Int = Int(estimated) + 128
        var buffer = [pid_t](repeating: 0, count: capacity)
        let filled: Int32 = buffer.withUnsafeMutableBufferPointer { (ptr: inout UnsafeMutableBufferPointer<pid_t>) -> Int32 in
            guard let base = ptr.baseAddress else { return 0 }
            return proc_listallpids(UnsafeMutableRawPointer(base), Int32(capacity * MemoryLayout<pid_t>.stride))
        }
        guard filled > 0 else { return [] }
        return Array(buffer.prefix(min(Int(filled), capacity)))
    }

    static func executablePath(of pid: pid_t) -> String? {
        let size: Int = 4 * 1024 // PROC_PIDPATHINFO_MAXSIZE (4 * MAXPATHLEN)
        var buffer = [UInt8](repeating: 0, count: size)
        let length: Int32 = buffer.withUnsafeMutableBufferPointer { (ptr: inout UnsafeMutableBufferPointer<UInt8>) -> Int32 in
            guard let base = ptr.baseAddress else { return 0 }
            return proc_pidpath(pid, UnsafeMutableRawPointer(base), UInt32(size))
        }
        guard length > 0 else { return nil }
        let bytes: ArraySlice<UInt8> = buffer.prefix(min(Int(length), size))
        let path: String = String(decoding: bytes, as: UTF8.self)
        return path.isEmpty ? nil : path
    }

    static func physicalFootprint(of pid: pid_t) -> Int64? {
        var info = rusage_info_v4()
        let result: Int32 = withUnsafeMutablePointer(to: &info) { (ptr: UnsafeMutablePointer<rusage_info_v4>) -> Int32 in
            ptr.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { (rebound: UnsafeMutablePointer<rusage_info_t?>) -> Int32 in
                proc_pid_rusage(pid, RUSAGE_INFO_V4, rebound)
            }
        }
        guard result == 0 else { return nil }
        return Int64(clamping: info.ri_phys_footprint)
    }

    static func bundleDisplayName(at bundlePath: String) -> String? {
        guard let bundle = Bundle(path: bundlePath) else { return nil }
        if let display = bundle.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String, !display.isEmpty {
            return display
        }
        if let name = bundle.object(forInfoDictionaryKey: "CFBundleName") as? String, !name.isEmpty {
            return name
        }
        return nil
    }
}
#endif
