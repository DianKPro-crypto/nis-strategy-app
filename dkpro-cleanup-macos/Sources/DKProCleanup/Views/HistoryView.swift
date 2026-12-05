import CleanupCore
import SwiftUI

/// Past cleanup reports, newest first. Selecting one opens a read-only report detail.
/// Presented as a sheet by RootView (model.isHistoryPresented); close with model.hideHistory().
struct HistoryView: View {
    @ObservedObject var model: AppModel
    @State private var selectedID: UUID? = nil
    @State private var isClearConfirmPresented: Bool = false

    var body: some View {
        Group {
            if let id: UUID = selectedID,
               let report: CleanupReport = model.history.first(where: { $0.id == id }) {
                ReportView(model: model, report: report, isHistorical: true,
                           onBack: { selectedID = nil })
            } else {
                list
            }
        }
        .background(Theme.Palette.background)
        .foregroundStyle(Theme.Palette.textPrimary)
        .tint(Theme.Palette.gold)
        .confirmationDialog(L("settings.history.clear.confirmTitle"), isPresented: $isClearConfirmPresented,
                            titleVisibility: .visible) {
            Button(L("settings.history.clear.confirm"), role: .destructive) {
                selectedID = nil
                model.clearHistory()
            }
            Button(L("common.cancel"), role: .cancel) {}
                .keyboardShortcut(.defaultAction)
        } message: {
            Text(L("settings.history.clear.message"))
        }
    }

    // MARK: List

    private var list: some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: Theme.Spacing.m) {
                VStack(alignment: .leading, spacing: 4) {
                    Text(L("history.title"))
                        .font(Theme.Fonts.title)
                        .accessibilityAddTraits(.isHeader)
                    Text(L("history.subtitle", CleanupPolicy.historyLimit))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }
                Spacer(minLength: Theme.Spacing.m)
                if !model.history.isEmpty {
                    Button(L("settings.history.clear")) { isClearConfirmPresented = true }
                        .buttonStyle(SecondaryButtonStyle(tint: Theme.Palette.textSecondary))
                }
                Button(L("common.close")) { model.hideHistory() }
                    .buttonStyle(SecondaryButtonStyle())
                    .keyboardShortcut(.cancelAction)
            }
            .padding(Theme.Spacing.l)

            if model.history.isEmpty {
                emptyState
            } else {
                ScrollView(.vertical) {
                    LazyVStack(spacing: Theme.Spacing.s) {
                        ForEach(model.history) { (report: CleanupReport) in
                            Button {
                                selectedID = report.id
                            } label: {
                                HistoryRow(report: report)
                            }
                            .buttonStyle(.plain)
                            .accessibilityHint(Text(L("history.row.hint")))
                        }
                    }
                    .padding(.horizontal, Theme.Spacing.l)
                    .padding(.bottom, Theme.Spacing.l)
                }
                .scrollIndicators(.automatic)
            }
        }
    }

    private var emptyState: some View {
        VStack(spacing: Theme.Spacing.m) {
            Image(systemName: "clock.arrow.circlepath")
                .font(.system(size: 36, weight: .light))
                .foregroundStyle(Theme.Palette.gold)
                .accessibilityHidden(true)
            Text(L("history.empty.title"))
                .font(Theme.Fonts.title)
            Text(L("history.empty.message"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 420)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .padding(Theme.Spacing.xl)
        .accessibilityElement(children: .combine)
    }
}

/// One past report: date, freed space, counts.
struct HistoryRow: View {
    let report: CleanupReport

    var body: some View {
        let date: String = CleanupText.longDateShortTime(report.date)
        let freed: String = L("report.hero.freed", Formatting.bytes(report.freedBytes))
        let counts: String = [
            LCount("history.row.files", report.tempFilesDeleted),
            LCount("history.row.browsers", report.browsersClosed),
            LCount("history.row.protected", report.protectedCount + report.skippedCount),
        ].joined(separator: " · ")

        HStack(alignment: .center, spacing: Theme.Spacing.m) {
            Image(systemName: "doc.text.magnifyingglass")
                .font(.system(size: 16, weight: .regular))
                .foregroundStyle(Theme.Palette.gold)
                .frame(width: 22)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                HStack(spacing: Theme.Spacing.s) {
                    Text(date)
                        .font(Theme.Fonts.bodyEmphasis)
                    if report.wasCancelled {
                        StatusBadge(text: L("history.row.cancelled"), kind: .neutral, systemImage: "pause.circle")
                            .fixedSize()
                    }
                    if !report.failures.isEmpty {
                        StatusBadge(text: LCount("report.failures", report.failures.count),
                                    kind: .danger, systemImage: "exclamationmark.circle")
                            .fixedSize()
                    }
                }
                Text(counts)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .monospacedDigit()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            Text(freed)
                .font(Font.system(size: 17, weight: .semibold, design: .serif))
                .foregroundStyle(Theme.Palette.gold)
                .monospacedDigit()
                .lineLimit(1)
            Image(systemName: "chevron.right")
                .font(.system(size: 12, weight: .semibold))
                .foregroundStyle(Theme.Palette.textSecondary)
                .accessibilityHidden(true)
        }
        .padding(.horizontal, Theme.Spacing.m)
        .padding(.vertical, 12)
        .dkCard(padding: 0)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("history.row.a11y", date, freed, counts)
                                 + (report.wasCancelled ? ", " + L("history.row.cancelled") : "")))
        .accessibilityAddTraits(.isButton)
    }
}
