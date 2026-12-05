import AppKit
import Foundation
import SwiftUI

/// Locates the SwiftPM resource bundle ("DKProCleanup_DKProCleanup.bundle").
///
/// Order (first hit wins):
///   1. Bundle.main.resourceURL/…  → release .app (scripts/build-app.sh copies it to Contents/Resources)
///   2. Bundle.main.bundleURL/…    → layouts that keep it next to the bundle root
///   3. directory of the executable → `swift run` / `.build/<config>/`
///   4. Bundle.module              → last resort (SwiftPM accessor; traps if nothing is found)
enum AppResources {
    static let bundleName: String = "DKProCleanup_DKProCleanup.bundle"

    static let bundle: Bundle = locateBundle()

    private static func locateBundle() -> Bundle {
        var candidates: [URL] = []
        if let resourceURL: URL = Bundle.main.resourceURL {
            candidates.append(resourceURL.appendingPathComponent(bundleName, isDirectory: true))
        }
        candidates.append(Bundle.main.bundleURL.appendingPathComponent(bundleName, isDirectory: true))
        if let executableURL: URL = Bundle.main.executableURL {
            candidates.append(executableURL.deletingLastPathComponent()
                .appendingPathComponent(bundleName, isDirectory: true))
        }
        for url in candidates {
            var isDirectory: ObjCBool = false
            if FileManager.default.fileExists(atPath: url.path, isDirectory: &isDirectory),
               isDirectory.boolValue,
               let found: Bundle = Bundle(url: url) {
                return found
            }
        }
        return Bundle.module
    }

    /// URL of an image shipped in Resources/Images (SwiftPM `.process` flattens it to the bundle root;
    /// the "Images" sub-directory is tried as a fallback).
    static func imageURL(named name: String, withExtension ext: String = "png") -> URL? {
        if let url: URL = bundle.url(forResource: name, withExtension: ext) {
            return url
        }
        return bundle.url(forResource: name, withExtension: ext, subdirectory: "Images")
    }
}

/// Small main-actor cache so brand images are decoded once.
@MainActor
enum BrandImageCache {
    private static var images: [String: NSImage] = [:]

    static func image(named name: String) -> NSImage? {
        if let cached: NSImage = images[name] { return cached }
        guard let url: URL = AppResources.imageURL(named: name),
              let image: NSImage = NSImage(contentsOf: url) else {
            return nil
        }
        images[name] = image
        return image
    }
}

/// Brand artwork. Always exposed to VoiceOver as "DIAN K. PRO".
/// Brand rule: the DK monogram is never shown alone as branding — pair it with the wordmark.
struct BrandImage: View {
    enum Asset: String {
        case logoFull = "dkpro-logo-full"
        case monogram = "dkpro-monogram"
        case wordmark = "dkpro-wordmark"
        case wordmarkOnly = "dkpro-wordmark-only"
        case tagline = "dkpro-tagline"
    }

    let asset: Asset

    init(_ asset: Asset) {
        self.asset = asset
    }

    var body: some View {
        Group {
            if let image: NSImage = BrandImageCache.image(named: asset.rawValue) {
                Image(nsImage: image)
                    .resizable()
                    .interpolation(.high)
                    .antialiased(true)
                    .aspectRatio(contentMode: .fit)
            } else {
                // Fail-soft: never show an empty hole if an asset is missing.
                Text(verbatim: "DIAN K. PRO")
                    .font(.system(size: 18, weight: .semibold, design: .serif))
                    .tracking(2)
                    .foregroundStyle(Theme.Palette.gold)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "DIAN K. PRO"))
        .accessibilityAddTraits(.isImage)
    }
}
