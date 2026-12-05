import CleanupCore
import SwiftUI

struct DashboardView: View {
    @ObservedObject var model: AppModel
    @Environment(\.openWindow) private var openWindow: OpenWindowAction

    var body: some View {
        ScrollView(.vertical) {
            VStack(spacing: 0) {
                header
                    .padding(.bottom, Theme.Spacing.m)

                hero
                    .padding(.bottom, Theme.Spacing.l)

                HStack(alignment: .top, spacing: Theme.Spacing.m) {
                    StorageCard(disk: model.disk, unavailable: model.diskUnavailable)
                    MemoryCard(memory: model.memory)
                }
                .padding(.bottom, Theme.Spacing.m + 4)

                footer
            }
            .padding(.horizontal, Theme.Spacing.xl)
            .padding(.top, 40) // clears the hidden title bar's window controls
            .padding(.bottom, Theme.Spacing.l)
            .frame(maxWidth: 1100)
            .frame(maxWidth: .infinity)
        }
        .scrollIndicators(.automatic)
        .onAppear { model.refreshMetrics() }
    }

    // MARK: Header — monogram + wordmark lockup (never the monogram alone)

    private var header: some View {
        HStack(alignment: .center, spacing: Theme.Spacing.m) {
            HStack(spacing: 12) {
                BrandImage(.monogram)
                    .frame(width: 34, height: 34)
                BrandImage(.wordmarkOnly)
                    .frame(height: 18)
                Rectangle()
                    .fill(Theme.Palette.hairline)
                    .frame(width: 1, height: 18)
                    .accessibilityHidden(true)
                Text(L("app.productSuffix"))
                    .font(Theme.Fonts.bodyEmphasis)
                    .tracking(1.5)
                    .foregroundStyle(Theme.Palette.textSecondary)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(verbatim: "DIAN K. PRO Cleanup"))
            .accessibilityAddTraits(.isHeader)

            Spacer(minLength: Theme.Spacing.m)

            StatusBadge(text: L("dashboard.badge.readOnly"), kind: .gold, systemImage: "lock.shield")
        }
    }

    // MARK: Hero

    private var hero: some View {
        VStack(spacing: Theme.Spacing.m) {
            Button {
                model.startScan()
            } label: {
                VStack(spacing: 6) {
                    Image(systemName: "sparkles")
                        .font(.system(size: 22, weight: .medium))
                        .accessibilityHidden(true)
                    Text(L("dashboard.cleanButton"))
                        .font(Theme.Fonts.heroButton)
                }
            }
            .buttonStyle(GoldCircleButtonStyle(diameter: 200))
            .keyboardShortcut(.defaultAction)
            .disabled(!model.canStartScan)
            .accessibilityLabel(Text(L("dashboard.cleanButton")))
            .accessibilityHint(Text(L("dashboard.cleanButton.hint")))
            .padding(.top, 14) // room for the outer hairline ring

            Text(L("dashboard.cleanSubtitle"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: Footer

    private var footer: some View {
        HStack(alignment: .center, spacing: Theme.Spacing.m) {
            lastCleanupSummary
            Spacer(minLength: Theme.Spacing.m)
            Button {
                model.showHistory()
            } label: {
                Label(L("dashboard.history"), systemImage: "clock.arrow.circlepath")
            }
            .buttonStyle(SecondaryButtonStyle())

            SettingsLink {
                Label(L("dashboard.settings"), systemImage: "gearshape")
            }
            .buttonStyle(SecondaryButtonStyle())

            Button {
                openWindow(id: WindowIDs.about)
            } label: {
                Label(L("dashboard.about"), systemImage: "info.circle")
            }
            .buttonStyle(SecondaryButtonStyle())
        }
    }

    @ViewBuilder
    private var lastCleanupSummary: some View {
        if let report: CleanupReport = model.lastReport {
            VStack(alignment: .leading, spacing: 2) {
                Text(L("dashboard.lastCleanup.title"))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                Text(L("dashboard.lastCleanup.summary",
                       DashboardFormat.relativeDate(report.date),
                       Formatting.bytes(report.freedBytes)))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textPrimary)
            }
            .accessibilityElement(children: .combine)
        } else {
            Text(L("dashboard.lastCleanup.none"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
        }
    }
}

enum DashboardFormat {
    static func relativeDate(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale.current
        formatter.dateStyle = .medium
        formatter.timeStyle = .short
        formatter.doesRelativeDateFormatting = true
        return formatter.string(from: date)
    }
}

// MARK: - Storage card

private struct StorageCard: View {
    let disk: DiskSnapshot?
    let unavailable: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: Theme.Spacing.s) {
                Eyebrow(text: L("dashboard.storage.title"))
                Spacer(minLength: Theme.Spacing.s)
                if let disk: DiskSnapshot = disk {
                    Label(disk.volumeName, systemImage: "internaldrive")
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .lineLimit(1)
                        .truncationMode(.middle)
                }
            }

            if let disk: DiskSnapshot = disk {
                VStack(alignment: .leading, spacing: 4) {
                    Text(Formatting.bytes(disk.availableBytes))
                        .font(Font.system(size: 34, weight: .semibold, design: .serif))
                        .foregroundStyle(Theme.Palette.textPrimary)
                        .minimumScaleFactor(0.7)
                        .lineLimit(1)
                    Text(L("dashboard.storage.availableOf", Formatting.bytes(disk.totalBytes)))
                        .font(Theme.Fonts.body)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }

                VStack(alignment: .leading, spacing: 6) {
                    ThinProgressBar(fraction: disk.usedFraction, height: 6)
                    Text(L("dashboard.storage.used", Formatting.percent(disk.usedFraction * 100)))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }
            } else if unavailable {
                Text(L("dashboard.storage.unavailable"))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textSecondary)
            } else {
                MeasuringPlaceholder()
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, minHeight: 150, alignment: .topLeading)
        .dkCard(padding: 20)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilitySummary))
    }

    private var accessibilitySummary: String {
        guard let disk: DiskSnapshot = disk else {
            return L("dashboard.storage.title") + ". " + (unavailable ? L("dashboard.storage.unavailable") : L("common.measuring"))
        }
        return L("dashboard.storage.a11y", disk.volumeName, Formatting.bytes(disk.availableBytes),
                 Formatting.bytes(disk.totalBytes))
    }
}

// MARK: - Memory card

private struct MemoryCard: View {
    let memory: MemorySnapshot?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Eyebrow(text: L("dashboard.memory.title"))
                Spacer()
                if let memory: MemorySnapshot = memory {
                    Text(L("dashboard.memory.installed", Formatting.bytes(memory.physicalMemoryBytes)))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }
            }

            if let memory: MemorySnapshot = memory {
                if memory.topApps.isEmpty {
                    Text(L("dashboard.memory.empty"))
                        .font(Theme.Fonts.body)
                        .foregroundStyle(Theme.Palette.textSecondary)
                } else {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(Array(memory.topApps.prefix(5))) { (app: AppMemoryUsage) in
                            MemoryRow(app: app, maxPercent: maxPercent(memory))
                        }
                    }
                }
                if memory.isPartial {
                    Text(L("dashboard.memory.partial"))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                }
            } else {
                MeasuringPlaceholder()
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, minHeight: 150, alignment: .topLeading)
        .dkCard(padding: 20)
    }

    private func maxPercent(_ memory: MemorySnapshot) -> Double {
        let top: Double = memory.topApps.map { $0.percentOfRAM }.max() ?? 0
        return max(top, 1)
    }
}

private struct MemoryRow: View {
    let app: AppMemoryUsage
    let maxPercent: Double

    var body: some View {
        HStack(alignment: .center, spacing: Theme.Spacing.s + 4) {
            Text(app.name)
                .font(Theme.Fonts.body)
                .lineLimit(1)
                .truncationMode(.tail)
                .frame(maxWidth: .infinity, alignment: .leading)
            // Bar scaled to the heaviest app so small differences remain readable.
            ThinProgressBar(fraction: app.percentOfRAM / maxPercent, height: 4,
                            fill: Theme.Palette.gold.opacity(0.85))
                .frame(width: 96)
            Text(Formatting.percent(app.percentOfRAM))
                .font(Theme.Fonts.bodyEmphasis)
                .monospacedDigit()
                .frame(minWidth: 52, alignment: .trailing)
        }
        .frame(minHeight: 18)
        .help(Formatting.bytes(app.footprintBytes))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("dashboard.memory.row.a11y", app.name,
                                   Formatting.percent(app.percentOfRAM),
                                   Formatting.bytes(app.footprintBytes))))
    }
}

private struct MeasuringPlaceholder: View {
    var body: some View {
        HStack(spacing: Theme.Spacing.s) {
            ProgressView()
                .controlSize(.small)
            Text(L("common.measuring"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
        }
    }
}
