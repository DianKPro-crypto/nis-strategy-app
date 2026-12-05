import AppKit
import CleanupCore
import CoreGraphics
import SwiftUI

/// Renders a CleanupReport as a one-page A4 PDF (595 × 842 pt), entirely locally.
/// Layout: dark brand band (#0B0B0C + wordmark) then a white, printable body with gold accents.
@MainActor
enum PDFReportRenderer {
    static let pageSize: CGSize = CGSize(width: 595, height: 842)

    /// Returns the PDF bytes, or nil if the PDF context could not be created.
    static func pdfData(for report: CleanupReport, generatedAt: Date = Date()) -> Data? {
        let page = PDFReportPage(report: report, generatedAt: generatedAt)
            .frame(width: pageSize.width, height: pageSize.height)
            .environment(\.colorScheme, .light)
            .environment(\.locale, Locale.current)

        let renderer = ImageRenderer(content: page)
        renderer.proposedSize = ProposedViewSize(width: pageSize.width, height: pageSize.height)

        let output = NSMutableData()
        var succeeded: Bool = false

        renderer.render { (size: CGSize, draw: (CGContext) -> Void) -> Void in
            var mediaBox = CGRect(x: 0, y: 0, width: pageSize.width, height: pageSize.height)
            guard let consumer: CGDataConsumer = CGDataConsumer(data: output as CFMutableData),
                  let context: CGContext = CGContext(consumer: consumer, mediaBox: &mediaBox, nil) else {
                return
            }
            context.beginPDFPage(nil)
            // Center the rendered view on the page should its size differ slightly from A4.
            let dx: CGFloat = max(0, (pageSize.width - size.width) / 2)
            let dy: CGFloat = max(0, (pageSize.height - size.height) / 2)
            if dx > 0 || dy > 0 {
                context.translateBy(x: dx, y: dy)
            }
            draw(context)
            context.endPDFPage()
            context.closePDF()
            succeeded = true
        }

        guard succeeded, output.length > 0 else { return nil }
        return output as Data
    }
}

// MARK: - Print layout (light body for printability; gold for accents only, never body text)

private enum PDFPalette {
    static let band: Color = Color(hex: 0x0B0B0C)
    static let gold: Color = Color(hex: 0xE3B34C)
    static let goldDeep: Color = Color(hex: 0xC9962F)
    static let ink: Color = Color(hex: 0x0B0B0C)
    /// ≈ 7.6:1 on white.
    static let inkSecondary: Color = Color(hex: 0x4A4740)
    static let rule: Color = Color(hex: 0xE6E1D6)
    static let tile: Color = Color(hex: 0xFAF8F3)
    static let track: Color = Color(hex: 0xEEEAE0)
}

private struct PDFReportPage: View {
    let report: CleanupReport
    let generatedAt: Date

    var body: some View {
        VStack(spacing: 0) {
            headerBand
            VStack(alignment: .leading, spacing: 20) {
                heroBlock
                metricsGrid
                memoryTable
                countsBlock
                Spacer(minLength: 0)
                footerBlock
            }
            .padding(.horizontal, 40)
            .padding(.top, 26)
            .padding(.bottom, 26)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Color.white)
        }
        .frame(width: PDFReportRenderer.pageSize.width, height: PDFReportRenderer.pageSize.height)
        .background(Color.white)
    }

    // MARK: Header band

    private var headerBand: some View {
        HStack(alignment: .center) {
            BrandImage(.wordmark)
                .frame(height: 34)
            Spacer(minLength: 12)
            VStack(alignment: .trailing, spacing: 4) {
                Text(L("pdf.title"))
                    .font(Font.system(size: 16, weight: .semibold, design: .serif))
                    .foregroundStyle(PDFPalette.gold)
                Text(CleanupText.longDateShortTime(report.date))
                    .font(Font.system(size: 10))
                    .foregroundStyle(Color.white.opacity(0.85))
            }
        }
        .padding(.horizontal, 40)
        .frame(height: 96)
        .frame(maxWidth: .infinity)
        .background(PDFPalette.band)
        .overlay(alignment: .bottom) {
            Rectangle().fill(PDFPalette.gold).frame(height: 2)
        }
    }

    // MARK: Hero

    private var heroBlock: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(L("report.hero.freed", Formatting.bytes(report.freedBytes)))
                .font(Font.system(size: 34, weight: .semibold, design: .serif))
                .foregroundStyle(PDFPalette.ink)
            Rectangle().fill(PDFPalette.gold).frame(width: 56, height: 3)
            if report.disk.totalBytes > 0 {
                Text(L("report.disk.available",
                       Formatting.bytes(report.disk.availableBytes),
                       Formatting.bytes(report.disk.totalBytes)))
                    .font(Font.system(size: 11))
                    .foregroundStyle(PDFPalette.inkSecondary)
                PDFBar(fraction: report.disk.usedFraction, height: 4)
                    .frame(width: 300)
            } else {
                Text(L("report.disk.unavailable"))
                    .font(Font.system(size: 11))
                    .foregroundStyle(PDFPalette.inkSecondary)
            }
            if report.wasCancelled {
                Text(L("report.cancelled"))
                    .font(Font.system(size: 10, weight: .semibold))
                    .foregroundStyle(PDFPalette.ink)
                    .padding(.top, 2)
            }
        }
    }

    // MARK: Metrics

    private var metricsGrid: some View {
        let tiles: [(String, String)] = [
            (L("report.metric.tempDeleted"), "\(report.tempFilesDeleted)"),
            (L("report.metric.browsersClosed"), "\(report.browsersClosed)"),
            (L("report.metric.protectedSkipped"), "\(report.protectedCount + report.skippedCount)"),
            (L("pdf.metric.deselected"), "\(report.deselectedCount)"),
            (L("report.metric.duration"), Formatting.duration(report.duration)),
            (L("pdf.metric.notResponding"), "\(report.browsersNotResponding)"),
        ]
        return VStack(spacing: 10) {
            ForEach(0..<2, id: \.self) { (row: Int) in
                HStack(spacing: 10) {
                    ForEach(0..<3, id: \.self) { (column: Int) in
                        let tile: (String, String) = tiles[row * 3 + column]
                        PDFTile(title: tile.0, value: tile.1)
                    }
                }
            }
        }
    }

    // MARK: Top memory

    private var memoryTable: some View {
        let apps: [AppMemoryUsage] = Array(report.memory.topApps.prefix(CleanupPolicy.topMemoryCount))
        return VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                Text(L("report.memory.title"))
                    .font(Font.system(size: 13, weight: .semibold, design: .serif))
                    .foregroundStyle(PDFPalette.ink)
                Spacer(minLength: 8)
                if report.memory.isPartial {
                    Text(L("report.memory.partial"))
                        .font(Font.system(size: 9))
                        .foregroundStyle(PDFPalette.inkSecondary)
                }
            }
            HStack(spacing: 8) {
                Text(L("pdf.memory.program")).frame(maxWidth: .infinity, alignment: .leading)
                Text(L("pdf.memory.memory")).frame(width: 80, alignment: .trailing)
                Text(L("pdf.memory.percent")).frame(width: 56, alignment: .trailing)
                Color.clear.frame(width: 110, height: 1)
            }
            .font(Font.system(size: 9, weight: .semibold))
            .foregroundStyle(PDFPalette.inkSecondary)
            Rectangle().fill(PDFPalette.rule).frame(height: 1)
            if apps.isEmpty {
                Text(L("dashboard.memory.empty"))
                    .font(Font.system(size: 10))
                    .foregroundStyle(PDFPalette.inkSecondary)
            } else {
                ForEach(Array(apps.enumerated()), id: \.offset) { (pair: (offset: Int, element: AppMemoryUsage)) in
                    HStack(spacing: 8) {
                        Text(verbatim: "\(pair.offset + 1). " + pair.element.name)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(Formatting.bytes(pair.element.footprintBytes))
                            .frame(width: 80, alignment: .trailing)
                        Text(Formatting.percent(pair.element.percentOfRAM))
                            .frame(width: 56, alignment: .trailing)
                        PDFBar(fraction: pair.element.percentOfRAM / 100, height: 4)
                            .frame(width: 110)
                    }
                    .font(Font.system(size: 10))
                    .foregroundStyle(PDFPalette.ink)
                    .padding(.vertical, 2)
                }
            }
        }
    }

    // MARK: Item counts

    private var countsBlock: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(L("pdf.counts.title"))
                .font(Font.system(size: 13, weight: .semibold, design: .serif))
                .foregroundStyle(PDFPalette.ink)
            Rectangle().fill(PDFPalette.rule).frame(height: 1)
            countLine(L("pdf.counts.tempItems"), report.tempItemsDeleted)
            countLine(L("pdf.counts.tempFiles"), report.tempFilesDeleted)
            countLine(L("pdf.counts.browsersClosed"), report.browsersClosed)
            countLine(L("pdf.counts.protected"), report.protectedCount)
            countLine(L("pdf.counts.skipped"), report.skippedCount)
            countLine(L("pdf.counts.failures"), report.failures.count)
        }
    }

    private func countLine(_ title: String, _ value: Int) -> some View {
        HStack {
            Text(title)
            Spacer(minLength: 8)
            Text(verbatim: "\(value)").monospacedDigit()
        }
        .font(Font.system(size: 10))
        .foregroundStyle(PDFPalette.ink)
    }

    // MARK: Footer

    private var footerBlock: some View {
        VStack(alignment: .leading, spacing: 4) {
            Rectangle().fill(PDFPalette.gold).frame(height: 1)
            HStack(alignment: .firstTextBaseline) {
                Text(verbatim: "Designed for Those Who Cannot Fail")
                    .font(Font.system(size: 10, design: .serif).italic())
                    .foregroundStyle(PDFPalette.ink)
                Spacer(minLength: 8)
                Text(L("pdf.generated", CleanupText.longDateShortTime(generatedAt)))
                    .font(Font.system(size: 9))
                    .foregroundStyle(PDFPalette.inkSecondary)
            }
            Text(L("pdf.privacy"))
                .font(Font.system(size: 8.5))
                .foregroundStyle(PDFPalette.inkSecondary)
        }
    }
}

private struct PDFTile: View {
    let title: String
    let value: String

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(Font.system(size: 9))
                .foregroundStyle(PDFPalette.inkSecondary)
                .lineLimit(2)
            Text(value)
                .font(Font.system(size: 17, weight: .semibold, design: .serif))
                .foregroundStyle(PDFPalette.ink)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
        }
        .padding(10)
        .frame(maxWidth: .infinity, minHeight: 58, alignment: .topLeading)
        .background(RoundedRectangle(cornerRadius: 6).fill(PDFPalette.tile))
        .overlay(alignment: .leading) {
            Rectangle().fill(PDFPalette.gold).frame(width: 2)
        }
        .overlay(RoundedRectangle(cornerRadius: 6).strokeBorder(PDFPalette.rule, lineWidth: 0.5))
    }
}

private struct PDFBar: View {
    let fraction: Double
    var height: CGFloat = 4

    var body: some View {
        GeometryReader { (proxy: GeometryProxy) in
            let clamped: Double = min(max(fraction.isFinite ? fraction : 0, 0), 1)
            ZStack(alignment: .leading) {
                Capsule().fill(PDFPalette.track)
                Capsule()
                    .fill(PDFPalette.goldDeep)
                    .frame(width: proxy.size.width * CGFloat(clamped))
            }
        }
        .frame(height: height)
    }
}
