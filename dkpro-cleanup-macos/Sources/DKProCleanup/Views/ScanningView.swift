import CleanupCore
import SwiftUI

/// Read-only analysis in progress. Calm ring, what is being looked at, Cancel (Esc).
struct ScanningView: View {
    @ObservedObject var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion: Bool
    @State private var rotating: Bool = false

    var body: some View {
        VStack(spacing: Theme.Spacing.xl) {
            Spacer(minLength: Theme.Spacing.xl)

            ring
                .frame(width: 168, height: 168)

            VStack(spacing: Theme.Spacing.s) {
                Text(L("scanning.title"))
                    .font(Theme.Fonts.display)
                    .accessibilityAddTraits(.isHeader)
                Text(L("scanning.subtitle"))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .multilineTextAlignment(.center)
            }

            VStack(alignment: .leading, spacing: 12) {
                ScanStepRow(systemImage: "folder", text: L("scanning.step.temp",
                                                           Int(CleanupPolicy.tempAgeThreshold / 86_400)))
                ScanStepRow(systemImage: "macwindow.on.rectangle", text: L("scanning.step.browsers"))
                ScanStepRow(systemImage: "lock.shield", text: L("scanning.step.readOnly"))
            }
            .frame(maxWidth: 460, alignment: .leading)
            .dkCard(padding: 20)

            Button(L("common.cancel")) {
                model.cancelScan()
            }
            .buttonStyle(SecondaryButtonStyle())
            .keyboardShortcut(.cancelAction)
            .accessibilityHint(Text(L("scanning.cancel.hint")))

            Spacer(minLength: Theme.Spacing.xl)
        }
        .padding(.horizontal, Theme.Spacing.xl)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .accessibilityElement(children: .contain)
        .onAppear {
            if !reduceMotion {
                withAnimation(.linear(duration: 2.4).repeatForever(autoreverses: false)) {
                    rotating = true
                }
            }
        }
    }

    private var ring: some View {
        ZStack {
            Circle()
                .stroke(Theme.Palette.track, lineWidth: 3)
            if reduceMotion {
                // Static, still clearly "in progress".
                ProgressView()
                    .controlSize(.large)
                    .tint(Theme.Palette.gold)
            } else {
                Circle()
                    .trim(from: 0, to: 0.22)
                    .stroke(Theme.Palette.goldGradient,
                            style: StrokeStyle(lineWidth: 3, lineCap: .round))
                    .rotationEffect(.degrees(rotating ? 360 : 0))
            }
            Image(systemName: "magnifyingglass")
                .font(.system(size: 30, weight: .light))
                .foregroundStyle(Theme.Palette.gold)
                .opacity(reduceMotion ? 0 : 1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(L("scanning.a11y")))
        .accessibilityAddTraits(.updatesFrequently)
    }
}

private struct ScanStepRow: View {
    let systemImage: String
    let text: String

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Image(systemName: systemImage)
                .font(.system(size: 13, weight: .medium))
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
