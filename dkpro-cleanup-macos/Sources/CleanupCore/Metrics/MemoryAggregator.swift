import Foundation

/// One measured process.
public struct ProcessMemorySample: Sendable, Hashable {
    public let pid: Int32
    public let executablePath: String
    public let footprintBytes: Int64

    public init(pid: Int32, executablePath: String, footprintBytes: Int64) {
        self.pid = pid
        self.executablePath = executablePath
        self.footprintBytes = footprintBytes
    }
}

/// Groups per-process footprints into applications (helpers are folded into their outermost .app).
public enum MemoryAggregator {

    /// Outermost ".app" bundle of an executable path, or the executable file name otherwise.
    public static func appKey(forExecutable path: String) -> (name: String, bundlePath: String?) {
        let components: [String] = path.components(separatedBy: "/")
        for (index, component) in components.enumerated() {
            if component.count > 4 && component.lowercased().hasSuffix(".app") {
                let name: String = String(component.dropLast(4))
                let bundlePath: String = components[0...index].joined(separator: "/")
                return (name, bundlePath.isEmpty ? nil : bundlePath)
            }
        }
        let fileName: String = (path as NSString).lastPathComponent
        return (fileName.isEmpty ? "?" : fileName, nil)
    }

    /// Aggregates samples by app, sorted by footprint (descending), limited to `top` entries.
    public static func aggregate(samples: [ProcessMemorySample], physicalMemory: Int64, top: Int,
                                 displayName: (String) -> String? = { _ in nil }) -> [AppMemoryUsage] {
        struct Group {
            var name: String
            var bundlePath: String?
            var bytes: Int64
            var count: Int
        }
        var groups: [String: Group] = [:]
        var order: [String] = []
        for sample in samples {
            let key = appKey(forExecutable: sample.executablePath)
            let groupKey: String = key.bundlePath.map { "app:" + $0 } ?? ("exe:" + key.name)
            let bytes: Int64 = max(0, sample.footprintBytes)
            if var existing = groups[groupKey] {
                existing.bytes = existing.bytes.addingReportingOverflow(bytes).overflow ? Int64.max : existing.bytes + bytes
                existing.count += 1
                groups[groupKey] = existing
            } else {
                groups[groupKey] = Group(name: key.name, bundlePath: key.bundlePath, bytes: bytes, count: 1)
                order.append(groupKey)
            }
        }

        var usages: [AppMemoryUsage] = []
        usages.reserveCapacity(order.count)
        for groupKey in order {
            guard let group = groups[groupKey] else { continue }
            var name: String = group.name
            if let bundle = group.bundlePath, let display = displayName(bundle), !display.isEmpty {
                name = display
            }
            let percent: Double = physicalMemory > 0 ? Double(group.bytes) / Double(physicalMemory) * 100 : 0
            usages.append(AppMemoryUsage(name: name, bundlePath: group.bundlePath, footprintBytes: group.bytes,
                                         percentOfRAM: percent, processCount: group.count))
        }

        usages.sort { (lhs: AppMemoryUsage, rhs: AppMemoryUsage) -> Bool in
            if lhs.footprintBytes != rhs.footprintBytes { return lhs.footprintBytes > rhs.footprintBytes }
            if lhs.name != rhs.name { return lhs.name < rhs.name }
            return (lhs.bundlePath ?? "") < (rhs.bundlePath ?? "")
        }
        return Array(usages.prefix(max(0, top)))
    }
}
