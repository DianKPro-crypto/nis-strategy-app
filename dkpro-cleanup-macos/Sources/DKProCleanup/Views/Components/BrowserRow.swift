import CleanupCore
import SwiftUI

/// One eligible automation browser instance (reliably identified) on the review screen.
struct BrowserRow: View {
    let candidate: BrowserCandidate
    @Binding var isSelected: Bool

    var body: some View {
        let title: String = CleanupText.browserTitle(candidate)
        let identifier: String = CleanupText.browserIdentifier(candidate)
        let windows: String = CleanupText.windowsBadge(candidate)
        let reasons: [String] = CleanupText.signals(candidate.signals)
        let why: String = reasons.joined(separator: " · ")
        let certain: String = L("review.browser.certain")

        Toggle(isOn: $isSelected) {
            HStack(alignment: .top, spacing: 12) {
                Image(systemName: candidate.isHeadless ? "eye.slash" : "macwindow")
                    .font(.system(size: 15, weight: .regular))
                    .foregroundStyle(Theme.Palette.gold)
                    .frame(width: 20)
                    .padding(.top, 2)
                    .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: Theme.Spacing.s) {
                        Text(title)
                            .font(Theme.Fonts.bodyEmphasis)
                            .foregroundStyle(Theme.Palette.textPrimary)
                            .lineLimit(1)
                        StatusBadge(text: windows, kind: .neutral,
                                    systemImage: candidate.isHeadless ? "eye.slash" : "macwindow")
                            .fixedSize()
                    }
                    Text(identifier)
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .monospacedDigit()
                    if !why.isEmpty {
                        (Text(L("review.browser.why")).fontWeight(.semibold) + Text(verbatim: " " + why))
                            .font(Theme.Fonts.secondary)
                            .foregroundStyle(Theme.Palette.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                            .help(CleanupText.signalDetails(candidate.signals))
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                StatusBadge(text: certain, kind: .success, systemImage: "checkmark.seal")
                    .fixedSize()
            }
            .padding(.leading, 4)
            .contentShape(Rectangle())
        }
        .toggleStyle(.checkbox)
        .padding(.vertical, 10)
        .padding(.horizontal, Theme.Spacing.m)
        .accessibilityLabel(Text(L("review.browser.row.a11y", title, identifier, windows, why, certain)))
        .accessibilityHint(Text(L("review.row.toggle.hint")))
    }
}
