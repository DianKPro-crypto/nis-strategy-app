import SwiftUI

/// Compact figure tile of the report grid.
struct MetricTile: View {
    let title: String
    let value: String
    let systemImage: String
    var detail: String? = nil
    var helpText: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 6) {
                Image(systemName: systemImage)
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Theme.Palette.gold)
                    .accessibilityHidden(true)
                Text(title)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text(value)
                .font(Font.system(size: 24, weight: .semibold, design: .serif))
                .foregroundStyle(Theme.Palette.textPrimary)
                .monospacedDigit()
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            if let detail: String = detail, !detail.isEmpty {
                Text(detail)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .lineLimit(2)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 92, alignment: .topLeading)
        .dkCard(padding: Theme.Spacing.m)
        .help(helpText ?? "")
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(accessibilityText))
    }

    private var accessibilityText: String {
        var parts: [String] = [title, value]
        if let detail: String = detail, !detail.isEmpty { parts.append(detail) }
        if let helpText: String = helpText, !helpText.isEmpty { parts.append(helpText) }
        return parts.joined(separator: ", ")
    }
}
