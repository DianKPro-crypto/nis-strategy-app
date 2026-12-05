import XCTest
@testable import CleanupCore

final class HistoryStoreTests: XCTestCase {
    private var tempDir: URL!

    override func setUpWithError() throws {
        tempDir = FileManager.default.temporaryDirectory
            .appendingPathComponent(UUID().uuidString, isDirectory: true)
            .appendingPathComponent("DKProCleanup", isDirectory: true)
    }

    override func tearDownWithError() throws {
        if let dir = tempDir {
            try? FileManager.default.removeItem(at: dir.deletingLastPathComponent())
        }
    }

    private func report(_ index: Int) -> CleanupReport {
        CleanupReport(date: Date(timeIntervalSince1970: 1_700_000_000 + Double(index) * 60),
                      duration: 12.5, freedBytes: Int64(index) * 1_000,
                      disk: DiskSnapshot(volumeName: "Macintosh HD", totalBytes: 1_000, availableBytes: 400),
                      memory: MemorySnapshot(physicalMemoryBytes: 16, topApps: [], isPartial: false),
                      tempFilesDeleted: index, tempItemsDeleted: index, browsersClosed: 0, browsersNotResponding: 0,
                      skippedCount: 0, protectedCount: 0, deselectedCount: 0, failures: [], wasCancelled: false,
                      results: [ItemResult(id: "temp:/t/\(index)", category: .tempFile, label: "/t/\(index)",
                                           outcome: .deleted(bytes: Int64(index), files: 1))])
    }

    func testEmptyWhenNoFile() {
        let store = HistoryStore(directory: tempDir)
        XCTAssertEqual(store.load(), [])
    }

    func testAppendLoadNewestFirstAndRoundTrip() throws {
        let store = HistoryStore(directory: tempDir)
        let older = report(1)
        let newer = report(2)
        try store.append(newer)
        try store.append(older) // inserted out of order on purpose
        let loaded = store.load()
        XCTAssertEqual(loaded, [newer, older])
    }

    func testCapAtHistoryLimitKeepsNewest() throws {
        let store = HistoryStore(directory: tempDir)
        for i in 0..<(CleanupPolicy.historyLimit + 5) {
            try store.append(report(i))
        }
        let loaded = store.load()
        XCTAssertEqual(loaded.count, CleanupPolicy.historyLimit)
        XCTAssertEqual(loaded.first?.tempFilesDeleted, CleanupPolicy.historyLimit + 4)
        XCTAssertEqual(loaded.last?.tempFilesDeleted, 5)
        let dates = loaded.map(\.date)
        XCTAssertEqual(dates, dates.sorted(by: >))
    }

    func testCorruptFileIsResilientAndBackedUp() throws {
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
        let store = HistoryStore(directory: tempDir)
        try Data("{ not json ]".utf8).write(to: store.fileURL)

        XCTAssertEqual(store.load(), [])
        XCTAssertTrue(FileManager.default.fileExists(atPath: store.corruptBackupURL.path))
        XCTAssertEqual(try Data(contentsOf: store.corruptBackupURL), Data("{ not json ]".utf8))

        // Store keeps working after corruption.
        let r = report(7)
        try store.append(r)
        XCTAssertEqual(store.load(), [r])
    }

    func testFilePermissionsAre0600AndDirectory0700() throws {
        let store = HistoryStore(directory: tempDir)
        try store.append(report(1))
        let fileAttrs = try FileManager.default.attributesOfItem(atPath: store.fileURL.path)
        let filePerms = (fileAttrs[.posixPermissions] as? NSNumber)?.intValue ?? -1
        XCTAssertEqual(filePerms & 0o777, 0o600)
        let dirAttrs = try FileManager.default.attributesOfItem(atPath: tempDir.path)
        let dirPerms = (dirAttrs[.posixPermissions] as? NSNumber)?.intValue ?? -1
        XCTAssertEqual(dirPerms & 0o777, 0o700)

        // Still 0600 after a rewrite.
        try store.append(report(2))
        let again = try FileManager.default.attributesOfItem(atPath: store.fileURL.path)
        XCTAssertEqual(((again[.posixPermissions] as? NSNumber)?.intValue ?? -1) & 0o777, 0o600)

        // No temporary files left behind.
        let leftovers = try FileManager.default.contentsOfDirectory(atPath: tempDir.path).filter { $0.hasSuffix(".tmp") }
        XCTAssertEqual(leftovers, [])
    }

    func testClear() throws {
        let store = HistoryStore(directory: tempDir)
        try store.append(report(1))
        try store.clear()
        XCTAssertEqual(store.load(), [])
        XCTAssertNoThrow(try store.clear()) // idempotent
    }

    func testConcurrentAppendsAreSerialized() throws {
        let store = HistoryStore(directory: tempDir)
        DispatchQueue.concurrentPerform(iterations: 20) { i in
            try? store.append(self.report(i))
        }
        XCTAssertEqual(store.load().count, 20)
    }
}
