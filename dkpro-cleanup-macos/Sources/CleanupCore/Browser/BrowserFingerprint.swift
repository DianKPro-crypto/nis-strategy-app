import Foundation
import CryptoKit

/// Identity hash of a process: executable path + arguments + start time (PID-reuse guard).
public enum BrowserFingerprint {
    public static func make(executablePath: String, arguments: [String], startTime: Date) -> String {
        let micros: Int64 = Int64(startTime.timeIntervalSince1970 * 1_000_000)
        let material: String = executablePath + "\u{0}" + arguments.joined(separator: "\u{0}") + "\u{0}" + String(micros)
        let digest = SHA256.hash(data: Data(material.utf8))
        return digest.map { String(format: "%02x", $0) }.joined()
    }
}
