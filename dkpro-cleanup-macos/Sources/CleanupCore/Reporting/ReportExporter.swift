import Foundation

/// Local export of a report (JSON for audit, CSV for spreadsheets). Nothing is sent anywhere.
public enum ReportExporter {

    public static func json(_ report: CleanupReport) throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        encoder.dateEncodingStrategy = .iso8601
        return try encoder.encode(report)
    }

    /// Decoder matching `json(_:)`.
    public static func decodeJSON(_ data: Data) throws -> CleanupReport {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return try decoder.decode(CleanupReport.self, from: data)
    }

    /// RFC 4180 CSV (CRLF line endings), one row per audited item.
    public static func csv(_ report: CleanupReport) -> String {
        var lines: [String] = ["category,label,outcome,bytes,files,detail"]
        for result in report.results {
            let row = describe(result.outcome)
            let fields: [String] = [
                result.category.rawValue,
                result.label,
                row.outcome,
                row.bytes.map { String($0) } ?? "",
                row.files.map { String($0) } ?? "",
                row.detail,
            ]
            lines.append(fields.map(escape).joined(separator: ","))
        }
        return lines.joined(separator: "\r\n") + "\r\n"
    }

    static func describe(_ outcome: ItemOutcome) -> (outcome: String, bytes: Int64?, files: Int?, detail: String) {
        switch outcome {
        case .deleted(let bytes, let files):
            return ("deleted", bytes, files, "")
        case .partiallyDeleted(let bytes, let files, let skipped):
            return ("partiallyDeleted", bytes, files, "skipped=\(skipped)")
        case .closed:
            return ("closed", nil, nil, "")
        case .notResponding:
            return ("notResponding", nil, nil, "")
        case .skipped(let reason):
            var detail: String = reason.code.rawValue
            if let extra = reason.detail, !extra.isEmpty { detail += ": " + extra }
            return ("skipped", nil, nil, detail)
        case .failed(let message):
            return ("failed", nil, nil, message)
        }
    }

    /// RFC 4180 quoting, plus neutralization of spreadsheet formula prefixes (CSV injection).
    static func escape(_ field: String) -> String {
        var value: String = field
        if let first = value.unicodeScalars.first, ["=", "+", "-", "@", "\t", "\r"].contains(String(first)) {
            value = "'" + value
        }
        let needsQuoting: Bool = value.contains(",") || value.contains("\"") || value.contains("\n")
            || value.contains("\r") || value.hasPrefix(" ") || value.hasSuffix(" ")
        guard needsQuoting else { return value }
        return "\"" + value.replacingOccurrences(of: "\"", with: "\"\"") + "\""
    }
}
