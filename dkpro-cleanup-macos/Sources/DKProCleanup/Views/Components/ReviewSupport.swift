import CleanupCore
import SwiftUI

/// Summary chip of the review header, e.g. "3 fenêtres de test".
struct SummaryChip: View {
    let text: String
    let systemImage: String
    var emphasized: Bool = false

    var body: some View {
        HStack(spacing: 6) {
            Image(systemName: systemImage)
                .font(.system(size: 12, weight: .semibold))
                .accessibilityHidden(true)
            Text(text)
                .font(Theme.Fonts.bodyEmphasis)
                .monospacedDigit()
        }
        .foregroundStyle(emphasized ? Theme.Palette.onGold : Theme.Palette.textPrimary)
        .padding(.horizontal, 12)
        .padding(.vertical, 6)
        .background(
            Capsule().fill(emphasized ? AnyShapeStyle(Theme.Palette.goldGradient)
                                      : AnyShapeStyle(Theme.Palette.surfaceElevated))
        )
        .overlay(Capsule().strokeBorder(Theme.Palette.hairline, lineWidth: emphasized ? 0 : 1))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(text))
    }
}

/// Calm informational banner (never alarmist): one line per notice.
struct NoticeBanner: View {
    let notices: [ScanNotice]

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            ForEach(notices, id: \.code) { (notice: ScanNotice) in
                HStack(alignment: .top, spacing: 10) {
                    Image(systemName: CleanupText.noticeIcon(notice.code))
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundStyle(Theme.Palette.gold)
                        .frame(width: 18)
                        .accessibilityHidden(true)
                    Text(CleanupText.notice(notice.code))
                        .font(Theme.Fonts.body)
                        .foregroundStyle(Theme.Palette.textPrimary)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .help(notice.detail ?? "")
                .accessibilityElement(children: .combine)
            }
        }
        .padding(Theme.Spacing.m)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                .fill(Theme.Palette.gold.opacity(0.07))
        )
        .overlay(
            RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                .strokeBorder(Theme.Palette.gold.opacity(0.30), lineWidth: 1)
        )
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(L("review.notices.a11y")))
    }
}

/// A browser instance that will never be touched, with its plain-language reason.
struct ProtectedBrowserRow: View {
    let candidate: BrowserCandidate

    var body: some View {
        let title: String = CleanupText.browserTitle(candidate)
        let identifier: String = CleanupText.browserIdentifier(candidate)
        let reason: String = CleanupText.protectionReason(candidate)
        let icon: String = CleanupText.skipIcon(candidate.protection?.code
            ?? (candidate.verdict == .ambiguous ? .ambiguousAutomation : .personalBrowser))

        HStack(alignment: .top, spacing: 12) {
            Image(systemName: "lock.shield")
                .font(.system(size: 14, weight: .regular))
                .foregroundStyle(Theme.Palette.success)
                .frame(width: 20)
                .padding(.top, 2)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(Theme.Fonts.bodyEmphasis)
                    .foregroundStyle(Theme.Palette.textPrimary)
                Text(identifier)
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .monospacedDigit()
                HStack(alignment: .top, spacing: 6) {
                    Image(systemName: icon)
                        .font(.system(size: 11, weight: .semibold))
                        .padding(.top, 1)
                        .accessibilityHidden(true)
                    Text(reason)
                        .font(Theme.Fonts.secondary)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .foregroundStyle(Theme.Palette.textPrimary)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            StatusBadge(text: L("review.protected.badge"), kind: .success, systemImage: "lock.fill")
                .fixedSize()
        }
        .padding(.vertical, 8)
        .padding(.horizontal, Theme.Spacing.m)
        .help(candidate.protection?.detail ?? "")
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("review.protected.browser.a11y", title, identifier, reason)))
    }
}

/// A temporary item that was skipped, shown in its reason group.
struct SkippedTempRow: View {
    let item: SkippedTempItem

    var body: some View {
        let name: String = (item.path as NSString).lastPathComponent
        HStack(spacing: 10) {
            Image(systemName: "lock")
                .font(.system(size: 11, weight: .semibold))
                .foregroundStyle(Theme.Palette.success)
                .frame(width: 20)
                .accessibilityHidden(true)
            Text(name.isEmpty ? item.path : name)
                .font(Theme.Fonts.secondary)
                .foregroundStyle(Theme.Palette.textPrimary)
                .lineLimit(1)
                .truncationMode(.middle)
            Text(CleanupText.abbreviatedPath(item.path))
                .font(Theme.Fonts.secondary)
                .foregroundStyle(Theme.Palette.textSecondary)
                .lineLimit(1)
                .truncationMode(.middle)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(.vertical, 4)
        .padding(.horizontal, Theme.Spacing.m)
        .help(item.path + (item.reason.detail.map { "\n" + $0 } ?? ""))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("review.protected.temp.a11y", item.path, CleanupText.skip(item.reason.code))))
    }
}
