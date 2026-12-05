# DIAN K. PRO Cleanup

*Designed for Those Who Cannot Fail.*

---

## Résumé exécutif (français)

**DIAN K. PRO Cleanup** est une application macOS native (SwiftUI, Apple Silicon et Intel, macOS 14 ou plus récent, testée pour macOS 26) qui fait deux choses, et seulement deux :

1. **Fichiers temporaires** — elle repère, dans votre dossier temporaire personnel (`$TMPDIR`), les fichiers et dossiers **non modifiés depuis plus de 7 jours** (strictement : un fichier âgé d'exactement 7 jours est conservé), puis les supprime **uniquement après votre confirmation explicite**.
2. **Navigateurs d'automatisation** — elle repère les fenêtres de navigateur **ouvertes par des outils de test** (Playwright, Puppeteer, Selenium, WebDriver) et restées ouvertes, puis les ferme poliment (signal SIGTERM, jamais de fermeture forcée), **toujours après confirmation**.

**Promesses de sécurité :**

- l'analyse est en **lecture seule** ; rien n'est supprimé ni fermé sans votre accord ;
- votre **Chrome personnel n'est jamais fermé**, ni la fenêtre que vous utilisez, ni une fenêtre utilisée dans les 5 dernières minutes ;
- les fenêtres pilotées par des **agents IA via une extension** (Claude, ChatGPT…) dans votre Chrome personnel **ne peuvent pas être distinguées** de vos propres onglets : elles sont donc protégées, et l'application vous le signale ;
- Safari piloté par WebDriver est **seulement signalé**, jamais fermé ;
- en cas de doute, l'élément est **protégé** (principe « fail-safe ») ;
- aucun accès réseau, aucune télémétrie, aucun droit administrateur, aucune commande shell ; aucune autorisation spéciale demandée (ni Accessibilité, ni Enregistrement de l'écran).

**Installation :** téléchargez le fichier `DKProCleanup-<version>.dmg` (artefact de la CI GitHub), ouvrez-le, glissez l'application dans **Applications**. Au premier lancement, comme l'application n'est pas encore notariée par Apple, macOS la bloque une fois : ouvrez **Réglages Système › Confidentialité et sécurité** et cliquez sur **« Ouvrir quand même »** (détails ci-dessous).

**À savoir :** macOS vide déjà périodiquement son dossier temporaire ; le gain d'espace peut donc être modeste. L'intérêt principal est la fermeture sûre des navigateurs de test oubliés et un rapport clair de ce qui a été fait.

---

## What it does

DIAN K. PRO Cleanup is a native macOS utility with a deliberately narrow scope:

| Area | What is proposed | What is never touched |
|---|---|---|
| Temporary files | Items in the current user's `$TMPDIR` (`/private/var/folders/…/T/`) whose newest of `mtime`/`ctime` is **strictly older than 7 × 24 h** | Anything newer or exactly 7 days old, symlinks, sockets/FIFOs/devices, files of other users, immutable/append-only/restricted files, open files, anything outside `$TMPDIR`, `$TMPDIR` itself |
| Browsers | Browser instances **reliably identified** as launched by a test-automation tool (Playwright, Puppeteer, Selenium/WebDriver, CDP with a temporary profile, Chrome for Testing…) | The user's personal browser, any ambiguous instance, the frontmost app, anything activated in the last 5 minutes, Safari (info only), Electron apps, PWA shims |

The flow is always **Scan (read-only) → Review → Confirm → Execute (with fresh re-validation) → Report**. A local history of the last 50 reports is kept in `~/Library/Application Support/DKProCleanup/history.json` (mode 0600). Reports can be exported to JSON or CSV locally.

## Safety promises

- Read-only scan. Nothing is deleted or closed without an explicit confirmation step.
- Every selected item is **re-validated from scratch** at execution time (same inode/device, still old enough, still not open; same PID + start time + fingerprint for browsers). Any change → skipped.
- Symlinks are never followed; all file operations are fd-relative (`openat`/`fstatat`/`unlinkat` with `O_NOFOLLOW` / `AT_SYMLINK_NOFOLLOW`).
- Browsers receive `SIGTERM` only. Never `SIGKILL`, never force-quit. Non-responding instances are reported, not killed.
- No shell (`ps`, `kill`, `rm` are never spawned), no network, no telemetry, no root, no special TCC permission.
- Fail-safe: whenever a check cannot be performed, the item is protected.

See [docs/SAFETY.md](docs/SAFETY.md) for the full threat model.

## Install (from the CI artifact)

1. On GitHub, open the latest successful run of the **DK Pro Cleanup (macOS)** workflow and download the `DKProCleanup-dmg` artifact (a zip containing `DKProCleanup-<version>.dmg`).
2. Open the DMG and drag **DKProCleanup** onto the **Applications** shortcut.
3. First launch: the app is currently **ad-hoc signed and not notarized** (no paid Apple Developer account yet), so macOS 15+ / macOS 26 blocks it the first time:
   - double-click the app once (macOS shows a warning and refuses);
   - open **System Settings › Privacy & Security**, scroll to the Security section and click **Open Anyway** next to "DKProCleanup was blocked…", then confirm with your password / Touch ID;
   - this is needed only once per installed version.

   Alternative (Terminal, for advanced users):

   ```bash
   xattr -dr com.apple.quarantine /Applications/DKProCleanup.app
   ```
4. Recommended: keep the app running (menu bar) and enable *Launch at login*, so the "recently active window" protection has at least 5 minutes of activity history (see [docs/LIMITATIONS.md](docs/LIMITATIONS.md)).

## Build from source

Requirements: macOS 14+, **Xcode 16 or newer** (Swift 6 toolchain; the package is compiled in Swift 5 language mode).

```bash
cd dkpro-cleanup-macos
swift test                    # unit tests (CleanupCore), deterministic, no real user data touched
./scripts/build-app.sh        # dist/DKProCleanup.app + dist/DKProCleanup-<version>.dmg
```

Useful variables for `build-app.sh`: `VERSION` (default `1.0.0`), `BUILD` (default: git commit count), `SIGNING_IDENTITY` (Developer ID; unset = ad-hoc), `SKIP_DMG=1`.

### Development in Xcode

Open `Package.swift` directly in Xcode (`File › Open…` or `xed .`). Select the **DKProCleanup** scheme to run the app, or **CleanupCore** / the test target to run tests (`⌘U`). No `.xcodeproj` is needed.

## Repository layout

```
Package.swift                  SwiftPM manifest (CleanupCore library, DKProCleanup app, tests)
Sources/CleanupCore/           all decision logic (scan, classify, remove, close, report)
Sources/DKProCleanup/          SwiftUI app shell (never touches files/processes directly)
Tests/CleanupCoreTests/        XCTest suites
Packaging/                     Info.plist, entitlements, AppIcon.icns
Branding/                      logo artwork (PNG)
scripts/                       build-app.sh, make-dmg.sh, notarize.sh
docs/                          ARCHITECTURE, SAFETY, TESTING, PACKAGING, LIMITATIONS, UX
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Safety & threat model](docs/SAFETY.md)
- [Testing & manual QA](docs/TESTING.md)
- [Packaging, signing, notarization](docs/PACKAGING.md)
- [Known limitations](docs/LIMITATIONS.md)
- [UX principles & screens](docs/UX.md)

© 2026 DIAN K. PRO — Designed for Those Who Cannot Fail
