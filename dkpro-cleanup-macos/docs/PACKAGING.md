# Packaging, signing and distribution

## Today: ad-hoc signed DMG (no Apple Developer account)

```bash
./scripts/build-app.sh          # → dist/DKProCleanup.app + dist/DKProCleanup-<VERSION>.dmg
```

What `build-app.sh` does:

1. `swift build -c release --arch arm64 --arch x86_64` → **universal binary** (Apple Silicon + Intel).
   If the universal build fails (e.g. toolchain without the Xcode build system), it falls back to
   the native architecture and logs it. `lipo -info` prints the result.
2. Assembles `dist/DKProCleanup.app`:
   - `Contents/MacOS/DKProCleanup` (from `--show-bin-path`)
   - `Contents/Info.plist` from `Packaging/Info.plist`, with `CFBundleShortVersionString = $VERSION`
     (default `1.0.0`) and `CFBundleVersion = $BUILD` (default `git rev-list --count HEAD`; note that
     CI's shallow checkout yields `1`) set via `PlistBuddy`, then `plutil -lint`
   - `Contents/PkgInfo`, `Contents/Resources/AppIcon.icns`
   - `Contents/Resources/DKProCleanup_DKProCleanup.bundle` (SwiftPM resources: logos)
3. Signs with the **Hardened Runtime** and `Packaging/DKProCleanup.entitlements` (empty dict):
   - `SIGNING_IDENTITY` set → `codesign --sign "$SIGNING_IDENTITY" --options runtime --timestamp`
   - unset → ad-hoc `codesign --sign - --options runtime`
4. `codesign --verify --deep --strict`.
5. Calls `scripts/make-dmg.sh`: stages the app plus an `/Applications` symlink, then
   `hdiutil create -format UDZO -volname "DIAN K. PRO Cleanup"`, `hdiutil verify`, prints the SHA-256.
   No AppleScript/Finder styling, so it works on headless CI runners.

CI (`.github/workflows/dkpro-cleanup-macos.yml`, `macos-15`) runs the tests, then this script, and
uploads `dist/*.dmg` as the `DKProCleanup-dmg` artifact (30-day retention).

### Gatekeeper on first launch (ad-hoc builds)

An ad-hoc signature is not trusted by Gatekeeper and the DMG is downloaded with the
`com.apple.quarantine` attribute. Since macOS 15 the old "right-click › Open" bypass is gone; on
macOS 15 / macOS 26 the user must, **once per version**:

1. try to open the app (it is blocked);
2. go to **System Settings › Privacy & Security** → *Security* → **Open Anyway**, authenticate.

Alternative for advanced users: `xattr -dr com.apple.quarantine /Applications/DKProCleanup.app`.

Apple Silicon requires every binary to be signed; the ad-hoc signature satisfies that requirement
(an unsigned arm64 binary would not run at all).

## Why not sandboxed / not on the Mac App Store

The App Sandbox forbids reading other processes' arguments and open files, which the safety rules
depend on (see [SAFETY.md](SAFETY.md#why-the-app-is-not-sandboxed)). The app is therefore
distributed as a Developer-ID-style DMG, signed with the Hardened Runtime and **no** entitlement
exceptions.

## Later: Developer ID + notarization

When Dr Sidibé enrols in the **Apple Developer Program** (99 USD / year):

1. In Xcode › Settings › Accounts (or developer.apple.com), create a **Developer ID Application**
   certificate; install it in the login keychain. Check: `security find-identity -v -p codesigning`.
2. Create an app-specific password at appleid.apple.com, then store notary credentials once:
   ```bash
   xcrun notarytool store-credentials "dkpro-notary" \
     --apple-id "<apple-id>" --team-id "<TEAMID>" --password "<app-specific-password>"
   ```
3. Build, sign, notarize, staple:
   ```bash
   export SIGNING_IDENTITY="Developer ID Application: <Name> (<TEAMID>)"
   export NOTARY_PROFILE="dkpro-notary"
   VERSION=1.1.0 ./scripts/build-app.sh
   ./scripts/notarize.sh            # signs the DMG, notarytool submit --wait, stapler staple + validate
   ```
   `notarize.sh` stops with a clear message if no Developer ID identity is present, if the app is
   still ad-hoc signed, or if `NOTARY_PROFILE` is missing.
4. Result: the DMG opens with no "Open Anyway" step; Gatekeeper validates the stapled ticket even offline.

For CI notarization later, import the certificate from encrypted GitHub secrets into a temporary
keychain and use `notarytool` with an App Store Connect API key — not needed today and
deliberately not configured (no secrets in the repository).

## Versioning

- `VERSION` → `CFBundleShortVersionString` (semantic version shown to the user, DMG file name).
- `BUILD` → `CFBundleVersion` (monotonic integer). Set it explicitly for releases
  (e.g. `BUILD=$GITHUB_RUN_NUMBER`) because CI checkouts are shallow.

## Icon & branding

`Packaging/AppIcon.icns` is generated from the provided artwork (`Branding/AppIcon-1024.png`).
There is no vector logo yet; in-app logos are PNG (see [LIMITATIONS.md](LIMITATIONS.md)).
