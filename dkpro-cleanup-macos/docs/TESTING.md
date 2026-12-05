# Testing

## Strategy

1. **All decisions live in `CleanupCore`** and are tested there. The SwiftUI shell contains no
   safety logic, so it is covered by the manual QA checklist below.
2. **Fakes for everything that could harm the machine.** Processes (`ProcessListing`), activity
   (`ActivityProviding`), signals (`ProcessSignaling`), open files (`OpenFileChecking`), time
   (`ClockProviding`) and closers/removers (for the executor) are deterministic fakes. **No test
   ever signals a real process or reads the user's real `$TMPDIR` for deletion.**
3. **Real file system, private fixtures.** Temp-scan and removal tests create their own tree under
   `FileManager.default.temporaryDirectory/<UUID>` (short ID to respect the 104-byte socket path
   limit), create real symlinks, Unix sockets and `chflags`-flagged files, and delete the fixture
   (after clearing flags and closing sockets) in `tearDown`. Because `ctime` cannot be set
   backwards, ageing is simulated with an **injected clock in the future** relative to the file's
   real `max(mtime, ctime)`. Roots are injected with `FixedTempRootProvider`.
4. **Boundaries are tested exactly**, with an injected clock: exactly 7 × 24 h is *not* eligible,
   7 × 24 h + 1 s is.
5. **Deterministic and parallel-safe.** No sleeps on wall-clock assumptions beyond tiny grace
   periods configured in tests; unique class names per file; CI runs `swift test --parallel`.

## Running

```bash
cd dkpro-cleanup-macos
swift test                         # all tests
swift test --parallel              # as in CI
swift test --filter TempScanTests  # one suite
swift test --filter BrowserCloserTests/testPIDReuseIsSkippedWithoutSignal
```

In Xcode: open `Package.swift`, choose the `DKProCleanup-Package` (or `CleanupCoreTests`) scheme,
`⌘U`.

CI (`.github/workflows/dkpro-cleanup-macos.yml`, macos-15, Xcode 16) runs
`swift test --parallel`, then `./scripts/build-app.sh`, and uploads the DMG and `test.log`.

## Required scenarios → tests

| Scenario | Test file | Tests |
|---|---|---|
| File **newer** than 7 days kept | `TempScanTests.swift` | `testFileNewerThanSevenDaysIsNotEligible` |
| File **older** than 7 days proposed | `TempScanTests.swift` | `testFileOlderThanSevenDaysIsEligible` |
| **Exactly 7 days** boundary (not eligible; +1 s eligible) | `TempScanTests.swift` | `testExactlySevenDaysIsNotEligibleButOneSecondMoreIs` |
| Old mtime but recent ctime kept | `TempScanTests.swift` | `testOldMtimeButRecentCtimeIsNotEligible` |
| Age re-checked at removal time | `SafeRemoverTests.swift` | `testRefusesWhenTooRecentAtRemovalTime` |
| **Symlinks** never followed / deleted | `TempScanTests.swift` | `testSymlinkToOutsideFileIsSkippedAndTargetUntouched`, `testSymlinkedDirectoryIsNotTraversed`, `testDirectoryContainingSymlinkIsNotOneCandidate` |
| Symlink swap after scan (TOCTOU) | `SafeRemoverTests.swift` | `testRefusesWhenFileReplacedBySymlinkAfterScan`, `testRefusesWhenInodeChanged`, `testRefusesWhenRootIsSymlinkOrUnresolved` |
| Path escape / root never deleted | `SafeRemoverTests.swift`, `ExecutorTests.swift` | `testRefusesPathEscapingRootViaDotDot`, `testRootIsNeverDeletedEvenIfEmpty`, `testCandidateEqualToRootOrEscapingIsNeverRemoved` |
| **Protected** files (flags, sockets, open files) | `TempScanTests.swift`, `SafeRemoverTests.swift` | `testImmutableFileIsSkipped`, `testUnixSocketIsSkipped`, `testOpenFileIsSkipped`, `testRefusesImmutableFile`, `testRefusesWhenOpenAtRemovalTime` |
| Partially eligible directories | `TempScanTests.swift`, `SafeRemoverTests.swift` | `testPartiallyEligibleDirectoryListsOnlyEligibleChildren`, `testFullyEligibleDirectoryIsSingleCandidate`, `testDirectoryWithNewIneligibleEntriesIsPartiallyDeleted`, `testRemovesFullyEligibleDirectory` |
| Authorized roots only | `TempScanTests.swift` | `testFixedRootProviderAcceptsFixtureRootAndNormalizes`, `testFixedRootProviderRejectsHomeDocumentsAndSymlinkedRoot`, `testUserTempRootProviderReturnsOnlyPrivateVarFolders` |
| Open-file index fail-safe | `TempScanTests.swift` | `testOpenFileIndexUnknownModeIsAlwaysOpen`, `testOpenFileIndexAncestorRule`, `testOpenFileIndexDetectsOwnOpenDescriptor` |
| Scan limits fail-safe | `TempScanTests.swift` | `testEntryLimitIsFailSafe` |
| **Personal browser** protected + agent notice (real `ps` ground truth) | `BrowserClassifierTests.swift` | `testPersonalChromeTreeIsProtectedWithAgentNotice`, `testPWAShimAndElectronAppsAreNotBrowsers` |
| **Uncertain browsers** stay protected | `BrowserClassifierTests.swift` | `testRemoteDebuggingPortOnlyWithDefaultProfileIsAmbiguous`, `testEnableAutomationWithRealProfileIsAmbiguous`, `testTemporaryProfileAloneIsAmbiguous`, `testProfileDirectoryFlagIsNotMistakenForProfile` |
| Automation reliably identified | `BrowserClassifierTests.swift` | `testPlaywrightChromiumIsEligibleAutomation`, `testPuppeteerHeadlessEligibleWithoutWindowsOrCoverage`, `testChromedriverParentedChromeIsSelenium`, `testGeckodriverFirefoxMarionetteIsAutomation` |
| **Active windows** protected | `BrowserClassifierTests.swift`, `BrowserCloserTests.swift` | `testFrontmostAutomationIsActivelyUsed`, `testRecentlyActiveAutomationIsProtected`, `testVisibleWindowsWithShortCoverageAreActivityUnknown`, `testVisibleWindowsWithFullCoverageAreEligible`, `testBecameFrontmostIsSkippedWithoutSignal` |
| Safari info only | `BrowserClassifierTests.swift` | `testSafaridriverMakesSafariInfoOnly`, `testSafariWithoutDriverIsPersonal` |
| PID reuse / fingerprint | `BrowserCloserTests.swift`, `BrowserClassifierTests.swift` | `testPIDReuseIsSkippedWithoutSignal`, `testChangedArgumentsFingerprintIsSkippedWithoutSignal`, `testProcessGoneIsSkippedWithoutSignal`, `testFingerprintDependsOnStartTimeAndArguments` |
| SIGTERM only, once, never SIGKILL | `BrowserCloserTests.swift` | `testNormalPathSendsOneSIGTERMAndCloses`, `testStillAliveAfterGraceIsNotRespondingWithSingleSignal`, `testSignalDeliveryFailureIsReportedAsFailed`, `testIneligibleCandidateIsRefused` |
| **Cancellation** | `ExecutorTests.swift`, `TempScanTests.swift` | `testCancellationAfterFirstItemSkipsRemaining`, `testExternalTaskCancellationDuringFirstItem`, `testCancellationStopsScan` |
| **Confirmation flow** (acts only on confirmed selection) | `ExecutorTests.swift` | `testActsOnlyOnSelectedAndEligibleItems`, `testEmptyPlanProducesEmptySummary`, `testBrowsersAreProcessedBeforeTempFiles`, `testProgressIsMonotonic` (+ UI confirmation sheet: manual QA) |
| **Reporting accuracy** | `ReportTests.swift` | `testReportBuilderAccuracy`, `testReportBuilderCancelledEmptyRun`, `testCSVHeaderAndRFC4180Quoting`, `testJSONRoundTripDecodesEqual`, `testFormattingIsLocaleAwareAndNonEmpty` |
| History persistence | `HistoryStoreTests.swift` | `testAppendLoadNewestFirstAndRoundTrip`, `testCapAtHistoryLimitKeepsNewest`, `testCorruptFileIsResilientAndBackedUp`, `testFilePermissionsAre0600AndDirectory0700`, `testConcurrentAppendsAreSerialized` |
| Memory grouping (helpers → app) | `MemoryAggregatorTests.swift` | `testChromeHelpersGroupedAndPWASeparate`, `testTopFiveOrderingAndPercent`, … |

Additional suites may be added by area (file names prefixed with the area, class names unique).

## Manual QA checklist (on the real Mac)

Run these on the target machine (Apple Silicon, macOS 26) with a freshly built DMG.

### Install & launch
- [ ] DMG opens, shows `DKProCleanup.app` and an `Applications` shortcut; volume name "DIAN K. PRO Cleanup".
- [ ] First launch blocked once → System Settings › Privacy & Security › **Open Anyway** works.
- [ ] No permission prompt appears at any time (no Accessibility, Screen Recording, Automation, Full Disk Access).
- [ ] Little Snitch / LuLu (if installed) shows **no network connection** attempted.
- [ ] App name, icon, "About" copyright are correct; French UI by default.

### Temp files
Prepare fixtures in your own `$TMPDIR` (only in a dedicated sub-folder):
```bash
QA="$TMPDIR/dkpro-qa"; mkdir -p "$QA/olddir"
echo old   > "$QA/old.txt";     touch -t 202501010000 "$QA/old.txt"
echo fresh > "$QA/fresh.txt"
echo inner > "$QA/olddir/a.txt"; touch -t 202501010000 "$QA/olddir/a.txt" "$QA/olddir"
ln -s ~/Documents "$QA/link-to-docs"
echo lock  > "$QA/locked.txt";  touch -t 202501010000 "$QA/locked.txt"; chflags uchg "$QA/locked.txt"
echo busy  > "$QA/busy.txt";    touch -t 202501010000 "$QA/busy.txt"; tail -f "$QA/busy.txt" &   # keeps it open
```
Note: `touch -t` sets `mtime` but `ctime` becomes *now*; since the rule uses `max(mtime, ctime)`,
these files will **not** be eligible until 7 days have passed. That is the expected, safe
behaviour — check that they appear as *too recent*. To test real deletion, prepare the folder and
come back after 7 days, or rely on existing old items in `$TMPDIR`.
- [ ] `fresh.txt` and all `touch -t` files are listed as protected *too recent* (ctime rule).
- [ ] `link-to-docs` is protected as *symlink*; `~/Documents` is untouched afterwards.
- [ ] `locked.txt` is protected (*protected flag*) once old enough; `busy.txt` is protected (*open*).
- [ ] Live sockets/dirs such as `ccd-ssh.501` are never proposed.
- [ ] Deselecting an item removes it from the confirmation summary; cancel at confirmation deletes nothing.
- [ ] After confirmation, report bytes/files match what disappeared (`du -sh` before/after).
- [ ] Clean up: `kill %1; chflags nouchg "$QA/locked.txt"; rm -rf "$QA"`.

### Browsers
Leave an automation browser open with Playwright (Node):
```bash
mkdir -p ~/qa-pw && cd ~/qa-pw && npm init -y >/dev/null && npm i -D playwright && npx playwright install chromium
cat > leave-open.mjs <<'JS'
import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage(); await page.goto('about:blank');
console.log('pid', browser.process()?.pid); await new Promise(() => {});   // keep open
JS
node leave-open.mjs
```
- [ ] With your personal Chrome open (no flags), the scan lists it as **protected — personal browser**, and shows the *AI agent extensions* notice if the Claude / ChatGPT native hosts are running.
- [ ] The Playwright window, immediately after launch, is protected (*recently active* / *activity unknown* if the app has run < 5 min).
- [ ] Click into another app, wait > 5 minutes with DK Pro Cleanup running, rescan: the Playwright instance becomes **eligible**.
- [ ] Bring the Playwright window to front, then confirm: it is skipped (*actively used*) — no signal sent.
- [ ] Normal confirm: the window closes gracefully; the report says *closed*; personal Chrome still open with all tabs.
- [ ] Headless run (`headless: true`) is eligible without the 5-minute observation requirement.
- [ ] Chrome PWAs (e.g. ElevenLabs app shim) and Electron apps (Claude.app) never appear as browsers.
- [ ] `safaridriver --enable` + a Safari WebDriver session → shown as *info only*, never selectable.

### Report & history
- [ ] Report shows freed space, disk after, top-5 memory apps, counts closed/skipped/protected/deselected.
- [ ] Export JSON and CSV; open the CSV in Numbers/Excel; open the JSON; values match the screen.
- [ ] History lists the run after relaunch; `~/Library/Application Support/DKProCleanup/history.json` is `-rw-------`.

### Accessibility
- [ ] VoiceOver reads every button, status and protection reason.
- [ ] Full keyboard navigation (Tab, Space, Return, Esc on sheets); Dynamic Type / larger text OK; Increase Contrast and Reduce Motion respected.
