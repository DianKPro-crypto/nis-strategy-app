import AppKit
import CleanupCore
import SwiftUI

/// Compact menu bar panel: free space, heaviest app, and a shortcut to the main window.
/// It never starts a scan or a cleanup by itself.
struct MenuBarView: View {
    @ObservedObject var model: AppModel
    @Environment(\.openWindow) private var openWindow: OpenWindowAction

    var body: some View {
        VStack(alignment: .leading, spacing: Theme.Spacing.m) {
            BrandImage(.wordmarkOnly)
                .frame(height: 14)
                .frame(maxWidth: .infinity, alignment: .leading)

            VStack(alignment: .leading, spacing: 12) {
                metricRow(systemImage: "internaldrive",
                          title: L("menubar.disk"),
                          value: diskValue)
                metricRow(systemImage: "memorychip",
                          title: L("menubar.topApp"),
                          value: topAppValue)
            }
            .dkCard(elevated: true, padding: Theme.Spacing.m)

            Button {
                MainWindowPresenter.present(using: openWindow)
            } label: {
                Text(L("menubar.clean"))
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(GoldButtonStyle(minWidth: 0))
            .keyboardShortcut(.defaultAction)
            .accessibilityHint(Text(L("menubar.clean.hint")))

            HStack(spacing: Theme.Spacing.s) {
                SettingsLink {
                    Text(L("dashboard.settings"))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(SecondaryButtonStyle())

                Button {
                    NSApp.terminate(nil)
                } label: {
                    Text(L("menubar.quit"))
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(SecondaryButtonStyle())
            }
        }
        .padding(Theme.Spacing.m)
        .frame(width: 300)
        .background(Theme.Palette.background)
        .foregroundStyle(Theme.Palette.textPrimary)
        .onAppear {
            model.refreshMetrics()
            model.startMetricsTimer()
        }
    }

    private var diskValue: String {
        if let disk: DiskSnapshot = model.disk {
            return L("menubar.disk.value", Formatting.bytes(disk.availableBytes))
        }
        return model.diskUnavailable ? L("common.unavailable") : L("common.measuring")
    }

    private var topAppValue: String {
        guard let memory: MemorySnapshot = model.memory else { return L("common.measuring") }
        guard let top: AppMemoryUsage = memory.topApps.first else { return L("common.unavailable") }
        return L("menubar.topApp.value", top.name, Formatting.percent(top.percentOfRAM))
    }

    private func metricRow(systemImage: String, title: String, value: String) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Image(systemName: systemImage)
                .font(.system(size: 13))
                .foregroundStyle(Theme.Palette.gold)
                .frame(width: 18)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                Text(value)
                    .font(Theme.Fonts.bodyEmphasis)
                    .lineLimit(1)
                    .truncationMode(.tail)
            }
            Spacer(minLength: 0)
        }
        .accessibilityElement(children: .combine)
    }
}
