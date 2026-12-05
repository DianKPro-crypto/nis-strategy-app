import CleanupCore
import SwiftUI

/// One of the "top memory" programs: name, footprint, % of RAM and a proportional gold bar.
struct MemoryBarRow: View {
    let usage: AppMemoryUsage
    let rank: Int

    var body: some View {
        let bytes: String = Formatting.bytes(usage.footprintBytes)
        let percent: String = Formatting.percent(usage.percentOfRAM)

        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: Theme.Spacing.s) {
                Text(verbatim: "\(rank)")
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.gold)
                    .monospacedDigit()
                    .frame(width: 16, alignment: .leading)
                Text(usage.name)
                    .font(Theme.Fonts.bodyEmphasis)
                    .foregroundStyle(Theme.Palette.textPrimary)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .help(usage.bundlePath ?? usage.name)
                Spacer(minLength: Theme.Spacing.s)
                Text(bytes)
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textPrimary)
                    .monospacedDigit()
                Text(percent)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .monospacedDigit()
                    .frame(minWidth: 56, alignment: .trailing)
            }
            ThinProgressBar(fraction: usage.percentOfRAM / 100, height: 4, fill: Theme.Palette.gold)
                .padding(.leading, 24)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("dashboard.memory.row.a11y", usage.name, percent, bytes)))
    }
}
