import CleanupCore
import SwiftUI

/// Switches on `AppModel.phase`. Background, alerts and the history sheet live here.
struct RootView: View {
    @ObservedObject var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion: Bool

    var body: some View {
        ZStack {
            Theme.Palette.background
                .ignoresSafeArea()

            content
                .id(model.phase.key)
                .transition(phaseTransition)
        }
        .dkAnimation(.easeInOut(duration: 0.35), value: model.phase.key, reduceMotion: reduceMotion)
        .foregroundStyle(Theme.Palette.textPrimary)
        .tint(Theme.Palette.gold)
        .onAppear {
            model.refreshMetrics()
            model.startMetricsTimer()
        }
        .sheet(isPresented: $model.isHistoryPresented) {
            HistoryView(model: model)
                .frame(minWidth: 720, minHeight: 520)
                .preferredColorScheme(.dark)
        }
        .alert(L("error.title"), isPresented: errorBinding) {
            Button(L("common.ok"), role: .cancel) { model.errorMessage = nil }
        } message: {
            Text(model.errorMessage ?? "")
        }
    }

    @ViewBuilder
    private var content: some View {
        switch model.phase {
        case .idle:
            DashboardView(model: model)
        case .scanning:
            ScanningView(model: model)
        case .review(let scan):
            ReviewView(model: model, scan: scan)
        case .executing(let progress):
            ExecutingView(model: model, progress: progress)
        case .report(let report):
            ReportView(model: model, report: report)
        case .failed(let message):
            FailedView(model: model, message: message)
        }
    }

    private var phaseTransition: AnyTransition {
        if reduceMotion { return .opacity }
        return .asymmetric(insertion: .opacity.combined(with: .scale(scale: 0.985)),
                           removal: .opacity)
    }

    private var errorBinding: Binding<Bool> {
        Binding<Bool>(
            get: { model.errorMessage != nil },
            set: { (presented: Bool) in if !presented { model.errorMessage = nil } }
        )
    }
}

/// Shown if a phase fails. Nothing has been modified at that point.
struct FailedView: View {
    @ObservedObject var model: AppModel
    let message: String

    var body: some View {
        VStack(spacing: Theme.Spacing.l) {
            Image(systemName: "exclamationmark.triangle")
                .font(.system(size: 36, weight: .regular))
                .foregroundStyle(Theme.Palette.danger)
                .accessibilityHidden(true)
            Text(L("failed.title"))
                .font(Theme.Fonts.title)
            Text(message)
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
                .multilineTextAlignment(.center)
                .frame(maxWidth: 480)
            Text(L("failed.nothingChanged"))
                .font(Theme.Fonts.secondary)
                .foregroundStyle(Theme.Palette.textSecondary)
            Button(L("common.backToDashboard")) { model.backToDashboard() }
                .buttonStyle(GoldButtonStyle())
                .keyboardShortcut(.defaultAction)
        }
        .padding(Theme.Spacing.xxl)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
