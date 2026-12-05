import SwiftUI

struct AboutView: View {
    var body: some View {
        VStack(spacing: Theme.Spacing.l) {
            BrandImage(.logoFull)
                .frame(maxWidth: 360, maxHeight: 280)
                .padding(.top, Theme.Spacing.xl)

            VStack(spacing: Theme.Spacing.xs) {
                Text(verbatim: "DIAN K. PRO Cleanup")
                    .font(Theme.Fonts.title)
                    .foregroundStyle(Theme.Palette.textPrimary)
                    .accessibilityAddTraits(.isHeader)
                Text(L("about.version", AboutInfo.version, AboutInfo.build))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .textSelection(.enabled)
            }

            Text(verbatim: "Designed for Those Who Cannot Fail")
                .font(Font.system(size: 15, weight: .regular, design: .serif).italic())
                .foregroundStyle(Theme.Palette.gold)

            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: L("about.privacy.title"))
                PrivacyRow(systemImage: "internaldrive", text: L("about.privacy.local"))
                PrivacyRow(systemImage: "wifi.slash", text: L("about.privacy.noNetwork"))
                PrivacyRow(systemImage: "eye.slash", text: L("about.privacy.noTelemetry"))
                PrivacyRow(systemImage: "hand.raised", text: L("about.privacy.consent"))
            }
            .frame(maxWidth: 420, alignment: .leading)
            .dkCard(padding: 20)

            Text(AboutInfo.copyright)
                .font(Theme.Fonts.secondary)
                .foregroundStyle(Theme.Palette.textSecondary)
                .padding(.bottom, Theme.Spacing.l)
        }
        .padding(.horizontal, Theme.Spacing.xl)
        .frame(width: 520)
        .background(Theme.Palette.background.ignoresSafeArea())
    }
}

private struct PrivacyRow: View {
    let systemImage: String
    let text: String

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Image(systemName: systemImage)
                .font(.system(size: 13))
                .foregroundStyle(Theme.Palette.gold)
                .frame(width: 18)
                .accessibilityHidden(true)
            Text(text)
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textPrimary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

enum AboutInfo {
    static var version: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String) ?? "1.0.0"
    }

    static var build: String {
        (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String) ?? "—"
    }

    /// The Info.plist copyright also carries the tagline, already shown above: keep this line short.
    static var copyright: String {
        let year: Int = Calendar(identifier: .gregorian).component(.year, from: Date())
        return "© \(year) DIAN K. PRO"
    }
}
