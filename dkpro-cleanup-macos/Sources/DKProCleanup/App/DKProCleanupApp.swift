import AppKit
import CleanupCore
import SwiftUI

enum AppStorageKeys {
    static let showMenuBarExtra: String = "showMenuBarExtra"
}

enum WindowIDs {
    static let main: String = "main"
    static let about: String = "about"
}

final class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Needed when launched as a bare SwiftPM executable (`swift run`); a no-op inside the .app.
        if NSApp.activationPolicy() != .regular {
            NSApp.setActivationPolicy(.regular)
        }
    }

    /// With the menu bar extra visible, the app keeps running after its window is closed.
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        let showMenuBarExtra: Bool = (UserDefaults.standard.object(forKey: AppStorageKeys.showMenuBarExtra) as? Bool) ?? true
        return !showMenuBarExtra
    }
}

@main
struct DKProCleanupApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate: AppDelegate
    @StateObject private var model: AppModel = AppModel()
    @AppStorage(AppStorageKeys.showMenuBarExtra) private var showMenuBarExtra: Bool = true

    var body: some Scene {
        WindowGroup(id: WindowIDs.main) {
            RootView(model: model)
                .frame(minWidth: 920, minHeight: 640)
                .preferredColorScheme(.dark)
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentMinSize)
        .defaultSize(width: 1040, height: 720)
        .commands {
            // One main window only: the model drives a single cleanup flow.
            CommandGroup(replacing: .newItem) {}
            CommandGroup(replacing: .appInfo) {
                AboutMenuButton()
            }
        }

        Window(L("about.windowTitle"), id: WindowIDs.about) {
            AboutView()
                .preferredColorScheme(.dark)
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentSize)

        MenuBarExtra(isInserted: $showMenuBarExtra) {
            MenuBarView(model: model)
                .preferredColorScheme(.dark)
        } label: {
            Image(systemName: "sparkles")
                .accessibilityLabel(Text(verbatim: "DIAN K. PRO Cleanup"))
        }
        .menuBarExtraStyle(.window)

        Settings {
            SettingsView(model: model)
                .preferredColorScheme(.dark)
        }
    }
}

/// "About DIAN K. PRO Cleanup" menu item (a View so it can read `openWindow`).
private struct AboutMenuButton: View {
    @Environment(\.openWindow) private var openWindow: OpenWindowAction

    var body: some View {
        Button(L("menu.about")) {
            openWindow(id: WindowIDs.about)
        }
    }
}

/// Brings the single main window to the front, opening it only if none exists.
@MainActor
enum MainWindowPresenter {
    static func present(using openWindow: OpenWindowAction) {
        NSApp.activate()
        // SwiftUI names WindowGroup windows "<id>-AppWindow-<n>".
        let existing: NSWindow? = NSApp.windows.first { (window: NSWindow) -> Bool in
            guard let identifier: String = window.identifier?.rawValue else { return false }
            return identifier == WindowIDs.main || identifier.hasPrefix(WindowIDs.main + "-")
        }
        if let window: NSWindow = existing {
            if window.isMiniaturized { window.deminiaturize(nil) }
            window.makeKeyAndOrderFront(nil)
        } else {
            openWindow(id: WindowIDs.main)
        }
    }
}
