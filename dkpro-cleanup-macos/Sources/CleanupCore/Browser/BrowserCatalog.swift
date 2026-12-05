import Foundation

/// Pure path / argument rules used to recognise browser processes. No system access.
public enum BrowserCatalog {

    /// Executable names of WebDriver servers.
    public static let driverNames: Set<String> = ["chromedriver", "msedgedriver", "geckodriver", "safaridriver"]
    /// Drivers that spawn and own the browser process (used for the `driverParent` signal).
    public static let parentDriverNames: Set<String> = ["chromedriver", "msedgedriver", "geckodriver"]

    static let testingPathMarkers: [String] = [
        "/ms-playwright/", "Google Chrome for Testing.app", "/.cache/puppeteer/", "/puppeteer/",
        "chrome-headless-shell", "/selenium/",
    ]
    static let tempPrefixes: [String] = ["/private/var/folders/", "/var/folders/", "/tmp/", "/private/tmp/"]
    static let tempProfileMarkers: [String] = [
        "playwright_chromiumdev_profile", "playwright_firefoxdev_profile", "puppeteer_dev_chrome_profile",
        "puppeteer_dev_firefox_profile", "rust_mozprofile", "scoped_dir", ".org.chromium.Chromium.",
    ]

    /// Browser family of a browser MAIN executable. Helpers, PWA shims (app_mode_loader),
    /// Electron apps and anything unknown return nil.
    public static func family(forExecutable path: String) -> BrowserFamily? {
        if path.isEmpty { return nil }
        if path.contains("Helper") || path.contains("/Frameworks/") { return nil }
        let comps: [String] = path.split(separator: "/", omittingEmptySubsequences: true).map(String.init)
        guard let exe = comps.last else { return nil }

        if exe == "chrome-headless-shell" { return .chromeForTesting }

        let n: Int = comps.count
        guard n >= 4, comps[n - 2] == "MacOS", comps[n - 3] == "Contents", comps[n - 4].hasSuffix(".app") else {
            return nil
        }
        let bundle: String = String(comps[n - 4].dropLast(4))

        switch bundle {
        case "Google Chrome", "Google Chrome Beta", "Google Chrome Dev", "Google Chrome Canary":
            return exe == bundle ? .chrome : nil
        case "Google Chrome for Testing":
            return exe == bundle ? .chromeForTesting : nil
        case "Chromium":
            return exe == "Chromium" ? .chromium : nil
        case "Nightly":
            return exe == "firefox" ? .firefox : nil
        case "Playwright":
            return exe == "Playwright" ? .webkit : nil
        case "Safari":
            return exe == "Safari" ? .safari : nil
        default:
            break
        }
        if bundle.hasPrefix("Microsoft Edge") && exe.hasPrefix("Microsoft Edge") { return .edge }
        if bundle.hasPrefix("Brave Browser") && exe.hasPrefix("Brave Browser") { return .brave }
        if bundle.hasPrefix("Firefox") && exe == "firefox" { return .firefox }
        if bundle.hasPrefix("Safari Technology Preview") && exe.hasPrefix("Safari Technology Preview") { return .safari }
        return nil
    }

    /// True for renderer/GPU/utility/content helpers. They belong to an instance but are never its root.
    public static func isHelperProcess(executablePath: String, arguments: [String]) -> Bool {
        if executablePath.contains("Helper") || executablePath.contains("/Frameworks/") { return true }
        for arg in arguments {
            if arg.hasPrefix("--type=") || arg == "-contentproc" { return true }
        }
        return false
    }

    /// A browser main process (not a helper, not a shim).
    public static func isMainBrowserProcess(_ process: ProcessSnapshot) -> Bool {
        guard family(forExecutable: process.executablePath) != nil else { return false }
        return !isHelperProcess(executablePath: process.executablePath, arguments: process.arguments)
    }

    /// Binaries distributed by test tools (Playwright, Puppeteer, Chrome for Testing, Selenium manager…).
    public static func isTestingBinary(_ path: String) -> Bool {
        for marker in testingPathMarkers where path.contains(marker) { return true }
        return false
    }

    public static func isDriver(executableName: String) -> Bool {
        driverNames.contains(executableName.lowercased())
    }

    public static func isParentDriver(executableName: String) -> Bool {
        parentDriverNames.contains(executableName.lowercased())
    }

    /// Profile directory located in a temporary place or named like a test-tool profile.
    public static func isTemporaryProfileLocation(_ path: String) -> Bool {
        for prefix in tempPrefixes where path.hasPrefix(prefix) { return true }
        for marker in tempProfileMarkers where path.contains(marker) { return true }
        return false
    }

    /// The user's real profile: under ~/Library/Application Support/ or ~/Library/Containers/.
    /// A nil profile (browser default) also counts as the personal profile.
    public static func isPersonalProfileLocation(_ path: String?, homeDirectory: String) -> Bool {
        guard let path = path else { return true }
        let home: String = homeDirectory.hasSuffix("/") ? String(homeDirectory.dropLast()) : homeDirectory
        if home.isEmpty { return false }
        if path.hasPrefix(home + "/Library/Application Support/") { return true }
        if path == home + "/Library/Containers" || path.hasPrefix(home + "/Library/Containers/") { return true }
        return false
    }
}
