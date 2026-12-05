import CleanupCore
import ServiceManagement
import SwiftUI

struct SettingsView: View {
    @ObservedObject var model: AppModel
    @AppStorage(AppStorageKeys.showMenuBarExtra) private var showMenuBarExtra: Bool = true

    @State private var launchAtLoginStatus: SMAppService.Status = .notRegistered
    @State private var launchAtLoginError: String?
    @State private var tempRoots: [String] = []
    @State private var rejectedRoots: [String] = []
    @State private var confirmClearHistory: Bool = false

    var body: some View {
        Form {
            Section {
                Toggle(L("settings.menuBar"), isOn: $showMenuBarExtra)
                    .accessibilityHint(Text(L("settings.menuBar.hint")))
                Text(L("settings.menuBar.hint"))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)

                Toggle(L("settings.launchAtLogin"), isOn: launchAtLoginBinding)
                if launchAtLoginStatus == .requiresApproval {
                    HStack {
                        Text(L("settings.launchAtLogin.requiresApproval"))
                            .font(Theme.Fonts.secondary)
                            .foregroundStyle(Theme.Palette.textSecondary)
                        Spacer()
                        Button(L("settings.launchAtLogin.openSettings")) {
                            SMAppService.openSystemSettingsLoginItems()
                        }
                    }
                }
                if let error: String = launchAtLoginError {
                    Text(error)
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.danger)
                }
            } header: {
                Text(L("settings.section.general"))
            }

            Section {
                LabeledContent(L("settings.rules.tempFolder")) {
                    VStack(alignment: .trailing, spacing: 2) {
                        if tempRoots.isEmpty && rejectedRoots.isEmpty {
                            Text(L("common.measuring"))
                        }
                        ForEach(tempRoots, id: \.self) { (root: String) in
                            Text(root)
                                .font(.system(size: 12, design: .monospaced))
                                .textSelection(.enabled)
                                .lineLimit(2)
                                .truncationMode(.middle)
                        }
                        ForEach(rejectedRoots, id: \.self) { (root: String) in
                            Text(L("settings.rules.tempFolder.rejected", root))
                                .font(Theme.Fonts.secondary)
                                .foregroundStyle(Theme.Palette.danger)
                        }
                    }
                }
                LabeledContent(L("settings.rules.threshold")) {
                    Text(L("settings.rules.threshold.value", Int(CleanupPolicy.tempAgeThreshold / 86_400)))
                }
                LabeledContent(L("settings.rules.browsers")) {
                    Text(L("settings.rules.browsers.value"))
                        .multilineTextAlignment(.trailing)
                        .fixedSize(horizontal: false, vertical: true)
                }
                LabeledContent(L("settings.rules.protection")) {
                    Text(L("settings.rules.protection.value"))
                        .multilineTextAlignment(.trailing)
                        .fixedSize(horizontal: false, vertical: true)
                }
            } header: {
                Text(L("settings.section.rules"))
            } footer: {
                Text(L("settings.rules.footer"))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
            }

            Section {
                LabeledContent(L("settings.history.count")) {
                    Text(L("settings.history.count.value", model.history.count, CleanupPolicy.historyLimit))
                        .monospacedDigit()
                }
                Button(L("settings.history.clear"), role: .destructive) {
                    confirmClearHistory = true
                }
                .disabled(model.history.isEmpty)
            } header: {
                Text(L("settings.section.history"))
            }
        }
        .formStyle(.grouped)
        .scrollContentBackground(.hidden)
        .background(Theme.Palette.background)
        .tint(Theme.Palette.gold)
        .frame(width: 560, height: 560)
        .onAppear(perform: reload)
        .confirmationDialog(L("settings.history.clear.confirmTitle"),
                            isPresented: $confirmClearHistory,
                            titleVisibility: .visible) {
            Button(L("settings.history.clear.confirm"), role: .destructive) {
                model.clearHistory()
            }
            Button(L("common.cancel"), role: .cancel) {}
        } message: {
            Text(L("settings.history.clear.message"))
        }
    }

    private var launchAtLoginBinding: Binding<Bool> {
        Binding<Bool>(
            get: { launchAtLoginStatus == .enabled },
            set: { (enabled: Bool) in setLaunchAtLogin(enabled) }
        )
    }

    private func setLaunchAtLogin(_ enabled: Bool) {
        launchAtLoginError = nil
        do {
            if enabled {
                try SMAppService.mainApp.register()
            } else {
                try SMAppService.mainApp.unregister()
            }
        } catch {
            launchAtLoginError = L("settings.launchAtLogin.error", error.localizedDescription)
        }
        launchAtLoginStatus = SMAppService.mainApp.status
    }

    private func reload() {
        launchAtLoginStatus = SMAppService.mainApp.status
        model.reloadHistory()
        // Read-only: realpath/lstat validation of $TMPDIR, exactly as the scanner does.
        let result: (roots: [String], rejected: [SkippedTempItem]) = UserTempRootProvider().authorizedRoots()
        tempRoots = result.roots
        rejectedRoots = result.rejected.map { $0.path }
    }
}
