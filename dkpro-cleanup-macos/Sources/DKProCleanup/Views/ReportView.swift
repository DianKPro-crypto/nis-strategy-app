import CleanupCore
import SwiftUI

/// End-of-cleanup report (also used read-only from History with `isHistorical: true`).
/// Shows only what actually happened — never estimates presented as results.
struct ReportView: View {
    @ObservedObject var model: AppModel
    let report: CleanupReport
    /// Read-only detail opened from History: "Retour" instead of "Terminé".
    var isHistorical: Bool = false
    /// Called by the "Retour" button when `isHistorical` is true.
    var onBack: (() -> Void)? = nil

    var body: some View {
        VStack(spacing: 0) {
            ScrollView(.vertical) {
                ReportContent(report: report, isHistorical: isHistorical)
                    .padding(.horizontal, Theme.Spacing.xl)
                    .padding(.top, isHistorical ? Theme.Spacing.l : 40)
                    .padding(.bottom, Theme.Spacing.l)
                    .frame(maxWidth: 980)
                    .frame(maxWidth: .infinity)
            }
            .scrollIndicators(.automatic)

            actionBar
        }
    }

    private var actionBar: some View {
        HStack(spacing: Theme.Spacing.m) {
            if isHistorical {
                Button {
                    onBack?()
                } label: {
                    Label(L("report.back"), systemImage: "chevron.left")
                }
                .buttonStyle(SecondaryButtonStyle())
                .keyboardShortcut(.cancelAction)
            }

            Spacer(minLength: Theme.Spacing.m)

            Menu {
                Button(L("report.export.pdf")) { model.exportReport(report, format: .pdf) }
                Button(L("report.export.json")) { model.exportReport(report, format: .json) }
                Button(L("report.export.csv")) { model.exportReport(report, format: .csv) }
            } label: {
                Label(L("report.export"), systemImage: "square.and.arrow.up")
                    .font(Theme.Fonts.bodyEmphasis)
            }
            .menuStyle(.borderlessButton)
            .menuIndicator(.visible)
            .fixedSize()
            .padding(.horizontal, Theme.Spacing.m)
            .padding(.vertical, 9)
            .background(
                RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                    .fill(Theme.Palette.surfaceElevated)
            )
            .overlay(
                RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                    .strokeBorder(Theme.Palette.hairline, lineWidth: 1)
            )
            .accessibilityLabel(Text(L("report.export")))
            .accessibilityHint(Text(L("report.export.hint")))

            if !isHistorical {
                Button(L("report.done")) { model.backToDashboard() }
                    .buttonStyle(GoldButtonStyle())
                    .keyboardShortcut(.defaultAction)
            }
        }
        .padding(.horizontal, Theme.Spacing.xl)
        .padding(.vertical, Theme.Spacing.m)
        .background(Theme.Palette.surface)
        .overlay(alignment: .top) {
            Rectangle().fill(Theme.Palette.hairline).frame(height: 1).accessibilityHidden(true)
        }
    }
}

/// The report body, shared by the live report and the History detail.
struct ReportContent: View {
    let report: CleanupReport
    var isHistorical: Bool = false

    private var columns: [GridItem] {
        [GridItem(.adaptive(minimum: 170, maximum: 320), spacing: Theme.Spacing.m)]
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Theme.Spacing.l) {
            if report.wasCancelled {
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: "pause.circle")
                        .foregroundStyle(Theme.Palette.gold)
                        .accessibilityHidden(true)
                    Text(L("report.cancelled"))
                        .font(Theme.Fonts.body)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .padding(.horizontal, Theme.Spacing.m)
                .padding(.vertical, 12)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(
                    RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                        .fill(Theme.Palette.gold.opacity(0.07))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                        .strokeBorder(Theme.Palette.gold.opacity(0.30), lineWidth: 1)
                )
                .accessibilityElement(children: .combine)
            }

            hero

            LazyVGrid(columns: columns, alignment: .leading, spacing: Theme.Spacing.m) {
                MetricTile(title: L("report.metric.tempDeleted"),
                           value: "\(report.tempFilesDeleted)",
                           systemImage: "doc",
                           detail: LCount("report.metric.tempItems", report.tempItemsDeleted))
                MetricTile(title: L("report.metric.browsersClosed"),
                           value: "\(report.browsersClosed)",
                           systemImage: "macwindow",
                           detail: report.browsersNotResponding > 0
                               ? LCount("report.metric.notResponding", report.browsersNotResponding) : nil)
                MetricTile(title: L("report.metric.protectedSkipped"),
                           value: "\(report.protectedCount + report.skippedCount)",
                           systemImage: "lock.shield",
                           detail: report.deselectedCount > 0
                               ? LCount("report.metric.deselected", report.deselectedCount) : nil,
                           helpText: L("report.metric.protectedSkipped.help",
                                       report.protectedCount, report.skippedCount,
                                       report.deselectedCount, report.browsersNotResponding))
                MetricTile(title: L("report.metric.duration"),
                           value: Formatting.duration(report.duration),
                           systemImage: "timer")
                MetricTile(title: L("report.metric.date"),
                           value: CleanupText.longDateShortTime(report.date),
                           systemImage: "calendar")
            }

            memorySection

            if !report.failures.isEmpty {
                failuresSection
            }

            footer
        }
    }

    // MARK: Hero

    private var hero: some View {
        VStack(alignment: .leading, spacing: Theme.Spacing.s) {
            Eyebrow(text: isHistorical ? L("report.eyebrow.historical") : L("report.eyebrow"))
            Text(L("report.hero.freed", Formatting.bytes(report.freedBytes)))
                .font(Font.system(size: 52, weight: .semibold, design: .serif))
                .foregroundStyle(Theme.Palette.gold)
                .lineLimit(1)
                .minimumScaleFactor(0.5)
                .accessibilityAddTraits(.isHeader)

            if report.disk.totalBytes > 0 {
                VStack(alignment: .leading, spacing: 8) {
                    Text(L("report.disk.available",
                           Formatting.bytes(report.disk.availableBytes),
                           Formatting.bytes(report.disk.totalBytes)))
                        .font(Theme.Fonts.body)
                        .foregroundStyle(Theme.Palette.textSecondary)
                    ThinProgressBar(fraction: report.disk.usedFraction, height: 4)
                        .frame(maxWidth: 420)
                }
                .accessibilityElement(children: .combine)
            } else {
                Text(L("report.disk.unavailable"))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textSecondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: Memory

    private var memorySection: some View {
        let apps: [AppMemoryUsage] = Array(report.memory.topApps.prefix(CleanupPolicy.topMemoryCount))
        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text(L("report.memory.title"))
                    .font(Theme.Fonts.cardTitle)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: Theme.Spacing.s)
                if report.memory.isPartial {
                    StatusBadge(text: L("report.memory.partial"), kind: .neutral, systemImage: "info.circle")
                        .help(L("dashboard.memory.partial"))
                }
            }
            if apps.isEmpty {
                Text(L("dashboard.memory.empty"))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textSecondary)
            } else {
                ForEach(Array(apps.enumerated()), id: \.offset) { (pair: (offset: Int, element: AppMemoryUsage)) in
                    MemoryBarRow(usage: pair.element, rank: pair.offset + 1)
                }
            }
            if report.memory.physicalMemoryBytes > 0 {
                Text(L("dashboard.memory.installed", Formatting.bytes(report.memory.physicalMemoryBytes)))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
            }
        }
        .dkCard(padding: Theme.Spacing.l)
    }

    // MARK: Failures (discreet)

    private var failuresSection: some View {
        DisclosureGroup {
            VStack(alignment: .leading, spacing: 6) {
                ForEach(Array(report.failures.prefix(100).enumerated()), id: \.offset) { (pair: (offset: Int, element: String)) in
                    Text(pair.element)
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .lineLimit(2)
                        .truncationMode(.middle)
                        .textSelection(.enabled)
                        .help(pair.element)
                }
                if report.failures.count > 100 {
                    Text(LCount("review.protected.more", report.failures.count - 100))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }
            }
            .padding(.top, Theme.Spacing.s)
            .frame(maxWidth: .infinity, alignment: .leading)
        } label: {
            HStack(spacing: Theme.Spacing.s) {
                Image(systemName: "exclamationmark.circle")
                    .foregroundStyle(Theme.Palette.danger)
                    .accessibilityHidden(true)
                Text(LCount("report.failures", report.failures.count))
                    .font(Theme.Fonts.bodyEmphasis)
            }
            .accessibilityElement(children: .combine)
        }
        .dkCard(padding: Theme.Spacing.m)
    }

    // MARK: Footer

    private var footer: some View {
        HStack(spacing: Theme.Spacing.m) {
            BrandImage(.wordmark)
                .frame(height: 22)
            Rectangle()
                .fill(Theme.Palette.hairline)
                .frame(width: 1, height: 18)
                .accessibilityHidden(true)
            Text(verbatim: "Designed for Those Who Cannot Fail")
                .font(Font.system(size: 13, design: .serif).italic())
                .foregroundStyle(Theme.Palette.textSecondary)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, Theme.Spacing.s)
        .accessibilityElement(children: .combine)
    }
}
