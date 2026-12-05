import Foundation
#if canImport(Darwin)
import Darwin
#elseif canImport(Glibc)
import Glibc
#endif

public enum HistoryStoreError: Error, Equatable, Sendable {
    case directoryUnavailable(String)
    case writeFailed(String)
}

/// Local, private history of cleanup reports (no network, no telemetry).
/// ~/Library/Application Support/DKProCleanup/history.json — directory 0700, file 0600.
public final class HistoryStore: @unchecked Sendable {
    public let directory: URL
    public var fileURL: URL { directory.appendingPathComponent("history.json", isDirectory: false) }
    public var corruptBackupURL: URL { directory.appendingPathComponent("history.json.corrupt", isDirectory: false) }

    private let lock = NSLock()

    public init(directory: URL? = nil) {
        if let directory = directory {
            self.directory = directory
        } else {
            let base: URL = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
                ?? URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Library/Application Support", isDirectory: true)
            self.directory = base.appendingPathComponent("DKProCleanup", isDirectory: true)
        }
    }

    /// Reports, newest first. A corrupt file yields [] and is kept aside as `history.json.corrupt`.
    public func load() -> [CleanupReport] {
        lock.lock()
        defer { lock.unlock() }
        return loadUnlocked()
    }

    /// Appends a report, keeping only the newest `CleanupPolicy.historyLimit` entries.
    public func append(_ report: CleanupReport) throws {
        lock.lock()
        defer { lock.unlock() }
        try ensureDirectory()
        var reports: [CleanupReport] = loadUnlocked().filter { $0.id != report.id }
        reports.append(report)
        reports = Self.sortedNewestFirst(reports)
        if reports.count > CleanupPolicy.historyLimit {
            reports = Array(reports.prefix(CleanupPolicy.historyLimit))
        }
        let data: Data
        do {
            data = try Self.makeEncoder().encode(reports)
        } catch {
            throw HistoryStoreError.writeFailed("encode: \(error)")
        }
        try atomicWrite(data)
    }

    public func clear() throws {
        lock.lock()
        defer { lock.unlock() }
        let path: String = fileURL.path
        var info = stat()
        if lstat(path, &info) == 0 {
            if unlink(path) != 0 {
                throw HistoryStoreError.writeFailed("unlink: errno \(errno)")
            }
        }
    }

    // MARK: Private

    private func loadUnlocked() -> [CleanupReport] {
        let path: String = fileURL.path
        var info = stat()
        guard lstat(path, &info) == 0 else { return [] }
        // Only a regular file is read (a symlink or anything else is treated as corrupt).
        guard (info.st_mode & mode_t(S_IFMT)) == mode_t(S_IFREG) else {
            backupCorruptFile()
            return []
        }
        guard let data = try? Data(contentsOf: fileURL) else { return [] }
        if data.isEmpty { return [] }
        do {
            let reports: [CleanupReport] = try Self.makeDecoder().decode([CleanupReport].self, from: data)
            return Self.sortedNewestFirst(reports)
        } catch {
            backupCorruptFile()
            return []
        }
    }

    private func backupCorruptFile() {
        let fm = FileManager.default
        let backup: String = corruptBackupURL.path
        var info = stat()
        if lstat(backup, &info) == 0 {
            _ = unlink(backup)
        }
        if rename(fileURL.path, backup) != 0 {
            // Could not move it aside: leave it in place; the next append overwrites it atomically.
            return
        }
        _ = try? fm.setAttributes([.posixPermissions: NSNumber(value: Int16(0o600))], ofItemAtPath: backup)
    }

    private func ensureDirectory() throws {
        let fm = FileManager.default
        var isDir: ObjCBool = false
        if fm.fileExists(atPath: directory.path, isDirectory: &isDir) {
            guard isDir.boolValue else {
                throw HistoryStoreError.directoryUnavailable("not a directory: \(directory.path)")
            }
        } else {
            do {
                try fm.createDirectory(at: directory, withIntermediateDirectories: true,
                                       attributes: [.posixPermissions: NSNumber(value: Int16(0o700))])
            } catch {
                throw HistoryStoreError.directoryUnavailable(String(describing: error))
            }
        }
        _ = chmod(directory.path, 0o700)
    }

    /// Writes to a 0600 temporary file in the same directory, fsyncs, then renames over the target.
    private func atomicWrite(_ data: Data) throws {
        let tmpPath: String = directory.appendingPathComponent(".history.\(UUID().uuidString).tmp").path
        let fd: Int32 = open(tmpPath, O_WRONLY | O_CREAT | O_EXCL | O_NOFOLLOW, mode_t(0o600))
        guard fd >= 0 else {
            throw HistoryStoreError.writeFailed("open: errno \(errno)")
        }
        var ok: Bool = fchmod(fd, mode_t(0o600)) == 0
        if ok {
            ok = data.withUnsafeBytes { (raw: UnsafeRawBufferPointer) -> Bool in
                guard let base = raw.baseAddress else { return raw.count == 0 }
                var offset: Int = 0
                while offset < raw.count {
                    let written: Int = write(fd, base + offset, raw.count - offset)
                    if written < 0 {
                        if errno == EINTR { continue }
                        return false
                    }
                    if written == 0 { return false }
                    offset += written
                }
                return true
            }
        }
        if ok { ok = fsync(fd) == 0 }
        let closed: Bool = close(fd) == 0
        guard ok && closed else {
            _ = unlink(tmpPath)
            throw HistoryStoreError.writeFailed("write: errno \(errno)")
        }
        if rename(tmpPath, fileURL.path) != 0 {
            let err: Int32 = errno
            _ = unlink(tmpPath)
            throw HistoryStoreError.writeFailed("rename: errno \(err)")
        }
    }

    private static func sortedNewestFirst(_ reports: [CleanupReport]) -> [CleanupReport] {
        return reports.sorted { (lhs: CleanupReport, rhs: CleanupReport) -> Bool in
            if lhs.date != rhs.date { return lhs.date > rhs.date }
            return lhs.id.uuidString < rhs.id.uuidString
        }
    }

    private static func makeEncoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        encoder.dateEncodingStrategy = .deferredToDate // full precision, exact round-trip
        return encoder
    }

    private static func makeDecoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .deferredToDate
        return decoder
    }
}
