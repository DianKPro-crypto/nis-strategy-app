import AppKit
import CleanupCore
import Foundation
import UniformTypeIdentifiers

enum ReportExportError: Error {
    case pdfRenderingFailed
}

/// Local export of a report to a file the user picks (NSSavePanel). PDF, JSON or CSV.
/// Nothing is sent anywhere; the file is written atomically.
@MainActor
enum ReportExportController {

    /// "DKPro-Cleanup-2026-12-05-1430" (report date, local time, POSIX digits).
    static func defaultBaseName(for date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.timeZone = TimeZone.current
        formatter.dateFormat = "yyyy-MM-dd-HHmm"
        return "DKPro-Cleanup-" + formatter.string(from: date)
    }

    static func defaultFileName(for report: CleanupReport, format: ReportExportFormat) -> String {
        return defaultBaseName(for: report.date) + "." + format.fileExtension
    }

    /// Encoded bytes of the report in the requested format.
    static func data(for report: CleanupReport, format: ReportExportFormat) throws -> Data {
        switch format {
        case .pdf:
            guard let pdf: Data = PDFReportRenderer.pdfData(for: report) else {
                throw ReportExportError.pdfRenderingFailed
            }
            return pdf
        case .json:
            return try ReportExporter.json(report)
        case .csv:
            return Data(ReportExporter.csv(report).utf8)
        }
    }

    /// Asks for a destination, then writes atomically.
    /// Returns the written URL, or nil if the user cancelled. Throws on rendering / write failure.
    @discardableResult
    static func exportWithSavePanel(_ report: CleanupReport, format: ReportExportFormat) throws -> URL? {
        let panel = NSSavePanel()
        panel.allowedContentTypes = [format.contentType]
        panel.canCreateDirectories = true
        panel.isExtensionHidden = false
        panel.title = L("export.panel.title")
        panel.nameFieldStringValue = defaultFileName(for: report, format: format)
        guard panel.runModal() == .OK, let url: URL = panel.url else { return nil }
        // Render before touching the destination so a failure never leaves a partial file.
        let payload: Data = try data(for: report, format: format)
        try payload.write(to: url, options: [.atomic])
        return url
    }
}
