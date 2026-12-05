import CleanupCore
import SwiftUI

/// Execution of the confirmed plan. Stop (Esc) leaves every unprocessed item untouched.
struct ExecutingView: View {
    @ObservedObject var model: AppModel
    let progress: ExecutionProgress
    @Environment(\.accessibilityReduceMotion) private var reduceMotion: Bool

    var body: some View {
        VStack(spacing: Theme.Spacing.xl) {
            Spacer(minLength: Theme.Spacing.xl)

            VStack(spacing: Theme.Spacing.s) {
                Text(model.isStopping ? L("executing.stoppingTitle") : L("executing.title"))
                    .font(Theme.Fonts.display)
                    .accessibilityAddTraits(.isHeader)
                Text(L("executing.count", progress.completed, progress.total))
                    .font(Theme.Fonts.body)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .monospacedDigit()
            }

            VStack(alignment: .leading, spacing: 12) {
                ThinProgressBar(fraction: progress.fraction, height: 8)
                    .dkAnimation(.easeOut(duration: 0.25), value: progress.completed, reduceMotion: reduceMotion)
                HStack(alignment: .firstTextBaseline, spacing: Theme.Spacing.s) {
                    Text(Formatting.percent(progress.fraction * 100))
                        .font(Theme.Fonts.bodyEmphasis)
                        .foregroundStyle(Theme.Palette.gold)
                        .monospacedDigit()
                    Text(currentLabel)
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .lineLimit(1)
                        .truncationMode(.middle)
                        .help(currentLabel)
                }
            }
            .frame(maxWidth: 560)
            .dkCard(padding: 20)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(Text(L("executing.a11y", progress.completed, progress.total, currentLabel)))
            .accessibilityAddTraits(.updatesFrequently)

            VStack(spacing: Theme.Spacing.m) {
                Button {
                    model.cancelExecution()
                } label: {
                    Label(model.isStopping ? L("executing.stopping") : L("executing.stop"),
                          systemImage: "stop.circle")
                }
                .buttonStyle(SecondaryButtonStyle(tint: Theme.Palette.danger))
                .keyboardShortcut(.cancelAction)
                .disabled(model.isStopping)
                .accessibilityHint(Text(L("executing.stop.explanation")))

                Text(L("executing.stop.explanation"))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: 480)
            }

            Spacer(minLength: Theme.Spacing.xl)
        }
        .padding(.horizontal, Theme.Spacing.xl)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var currentLabel: String {
        progress.currentLabel.isEmpty ? L("executing.preparing") : progress.currentLabel
    }
}
