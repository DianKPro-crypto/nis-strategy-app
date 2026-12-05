import Foundation

/// Disk capacity of the volume holding the user's home, as Finder reports it
/// ("available for important usage" includes purgeable space macOS can reclaim).
public struct SystemDiskUsageProvider: DiskUsageProviding {
    public let volumeURL: URL

    public init(volumeURL: URL = URL(fileURLWithPath: NSHomeDirectory())) {
        self.volumeURL = volumeURL
    }

    public func snapshot() throws -> DiskSnapshot {
        let keys: Set<URLResourceKey> = [
            .volumeAvailableCapacityForImportantUsageKey,
            .volumeAvailableCapacityKey,
            .volumeTotalCapacityKey,
            .volumeLocalizedNameKey,
        ]
        let values: URLResourceValues
        do {
            values = try volumeURL.resourceValues(forKeys: keys)
        } catch {
            throw CleanupError.diskInfoUnavailable(String(describing: error))
        }

        guard let total: Int = values.volumeTotalCapacity, total > 0 else {
            throw CleanupError.diskInfoUnavailable("volume total capacity unavailable")
        }

        var available: Int64 = -1
        if let important: Int64 = values.volumeAvailableCapacityForImportantUsage, important >= 0 {
            available = important
        } else if let plain: Int = values.volumeAvailableCapacity, plain >= 0 {
            available = Int64(plain)
        }
        guard available >= 0 else {
            throw CleanupError.diskInfoUnavailable("volume available capacity unavailable")
        }

        let totalBytes: Int64 = Int64(total)
        let name: String = values.volumeLocalizedName ?? ""
        return DiskSnapshot(volumeName: name, totalBytes: totalBytes, availableBytes: min(available, totalBytes))
    }
}
