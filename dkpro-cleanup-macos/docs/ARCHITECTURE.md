# Architecture

DIAN K. PRO Cleanup is a SwiftPM package with two production targets and one test target
(`Package.swift`, tools 5.9, Swift 5 language mode, macOS 14+):

| Target | Kind | Role |
|---|---|---|
| `CleanupCore` | library | **Every decision that can delete or close something.** Pure Swift + Darwin/libc + Foundation (AppKit/CoreGraphics only for the live activity monitor and environment wiring, behind `#if canImport(AppKit)`). Fully unit-tested. |
| `DKProCleanup` | executable (SwiftUI app) | UI shell: App, Theme, Views, Export. Talks only to `CleanupEnvironment`; never touches the file system or processes itself. Resources (logo PNGs) are processed into `DKProCleanup_DKProCleanup.bundle`. |
| `CleanupCoreTests` | XCTest | Deterministic tests with fakes and private fixtures. |

## Module map (CleanupCore)

```
Sources/CleanupCore/
├── Models/Models.swift            Shared contract: policy constants, SkipCode/SkipReason, candidates,
│                                  ScanResult, CleanupPlan, ItemOutcome, ExecutionSummary, CleanupReport
├── System/Abstractions.swift      OS seams: ClockProviding, ProcessListing, OpenFileChecking,
│                                  ActivityProviding, ProcessSignaling, DiskUsageProviding,
│                                  MemoryUsageProviding, TempRootProviding + module seams
│                                  TempScanning, BrowserDetecting, TempItemRemoving, BrowserClosing
├── TempScan/
│   ├── TempRootProvider.swift     UserTempRootProvider ($TMPDIR via confstr, must realpath under
│   │                              /private/var/folders/), FixedTempRootProvider (tests / future roots)
│   ├── PosixFS.swift              Thin fd-relative wrappers: openat(O_NOFOLLOW), fstatat(AT_SYMLINK_NOFOLLOW),
│   │                              directory listing, FileStat (mode, uid, flags, dev, ino, times, blocks)
│   ├── TempFileScanner.swift      Read-only scan + TempEligibility rules (age, type, owner, flags, device)
│   ├── OpenFileIndex.swift        libproc snapshot of open vnode paths + cwds of the user's processes
│   └── SafeRemover.swift          Re-validating, fd-relative removal of ONE candidate
├── Browser/
│   ├── SystemProcessLister.swift  sysctl KERN_PROC_UID + KERN_PROCARGS2 (no `ps`)
│   ├── BrowserCatalog.swift       Known browser executables, testing binaries, drivers, profile locations
│   ├── BrowserClassifier.swift    Pure: processes + ActivityState → [BrowserCandidate] + notices
│   ├── BrowserFingerprint.swift   Hash(executable path, arguments, start time)
│   ├── BrowserDetector.swift      Lister + activity + classifier (BrowserDetecting)
│   ├── BrowserCloser.swift        Re-validate, then SIGTERM main process, poll, never SIGKILL
│   ├── POSIXProcessSignaler.swift kill(pid, SIGTERM) / kill(pid, 0)
│   └── WorkspaceActivityMonitor.swift NSWorkspace activations + CGWindowList owner PIDs (no titles)
├── Engine/
│   ├── ScanEngine.swift           Runs temp scan and browser detection concurrently, merges notices
│   └── CleanupEnvironment.swift   Production wiring (`CleanupEnvironment.live()`), fresh-index decorators
├── Execution/CleanupExecutor.swift Executes a confirmed CleanupPlan: browsers first, then temp items
├── Metrics/                       Disk (volume capacity "important usage"), memory (libproc footprint,
│                                  MemoryAggregator groups helpers into their outermost .app)
├── Reporting/                     ReportBuilder (from actual outcomes), ReportExporter (JSON / CSV), Formatting
└── Audit/HistoryStore.swift       Local history (last 50 reports), 0700 dir / 0600 file, corrupt-file backup
```

## App shell (DKProCleanup)

The app follows **MVVM**:

- **App** — `@main` SwiftUI `App`; creates `CleanupEnvironment.live()` on the main actor (which starts
  the activity monitor) and injects it.
- **ViewModels** — `@MainActor` observable objects that drive the state machine
  `idle → scanning → review → confirming → executing → report`. They hold the `ScanResult`, the user's
  selection, and build the `CleanupPlan` only when the user confirms.
- **Views** — Dashboard, Scan progress, Review (temp + browsers, with protected items and reasons),
  Confirmation sheet, Execution progress, Report, History. See [UX.md](UX.md).
- **Theme** — DIAN K. PRO palette (black `#0B0B0C`, gold `#E3B34C`), typography, components.
- **Export** — `NSSavePanel` + `ReportExporter.json/csv`; files are written only where the user chooses.

View models never call POSIX or process APIs; they call `scanEngine.scan`, `executor.execute`,
`disk.snapshot`, `memory.snapshot`, `ReportBuilder.build`, and `history.append`.

> Status: the app-shell sources are developed in parallel with this document; the contract above
> (`CleanupEnvironment`, `Models.swift`, `Abstractions.swift`) is what they build against.

## Data flow

```
                  ┌────────────── read-only ──────────────┐
User: "Analyser" →│ ScanEngine.scan()                     │
                  │  ├─ TempScanning.scan()  (detached)   │→ TempScanResult (candidates + skipped w/ reasons)
                  │  └─ BrowserDetecting.detect() (det.)  │→ [BrowserCandidate] (eligible + protected) + notices
                  └───────────────────────────────────────┘
                                   │ ScanResult
                                   ▼
                    Review screen (user ticks / unticks; protected items shown, not selectable)
                                   │
                    Confirmation sheet (explicit summary: N items, X bytes, M browsers)
                                   │ CleanupPlan(scan, selectedTempIDs, selectedBrowserIDs, confirmedAt)
                                   ▼
                  ┌────────────── acting ─────────────────┐
                  │ CleanupExecutor.execute(plan)         │
                  │  1. browsers: BrowserCloser.close()   │  fresh process list + reclassification,
                  │                                       │  PID+startTime+fingerprint match, SIGTERM
                  │  2. temp:     SafeRemover.remove()    │  fresh open-file index, fd-relative re-check
                  │  progress callback, cancellation      │
                  └───────────────────────────────────────┘
                                   │ ExecutionSummary (one ItemResult per selected item)
                                   ▼
            ReportBuilder.build(scan, plan, summary, disk-after, memory-after) → CleanupReport
                                   │
                        HistoryStore.append · ReportExporter (JSON/CSV) · Report screen
```

Key properties:

- **Candidates are not commands.** The scan only produces candidates; `CleanupPlan.selectedBrowsers`
  is restricted to `scan.eligibleBrowsers`, and the executor re-filters (`isEligible`, ID in the
  selection, de-duplication) as defence in depth.
- **Re-validation at the point of action.** `SafeRemover` and `BrowserCloser` trust nothing from the
  scan except identity (path + dev/inode, PID + start time + fingerprint) and redo every check.
- **Fresh indexes.** In production, `CleanupEnvironment` wraps the scanner and remover so the
  open-file index is rebuilt for every scan and at most every 2 s during removal (per root).
- **Report from facts.** `ReportBuilder` counts actual outcomes (`deleted`, `partiallyDeleted`,
  `closed`, `notResponding`, `skipped`, `failed`), never the plan.
- **Concurrency.** Scanning runs in detached tasks off the main actor; cancellation is bridged
  through a lock-protected flag. The executor is `async`, reports `ExecutionProgress`, and stops
  between items when cancelled (remaining items become `.skipped(.cancelled)`).

## Why the core is protocol-driven

Every OS interaction is behind a protocol from `Abstractions.swift`:

1. **Testability of safety rules.** The rules that matter (7-day boundary, PID reuse, frontmost
   protection, "exactly one SIGTERM, never SIGKILL") are tested with deterministic fakes
   (`ClockProviding`, `ProcessListing`, `ActivityProviding`, `ProcessSignaling`, `OpenFileChecking`)
   — no real processes are ever signalled by tests.
2. **Fail-safe defaults are part of the contract.** E.g. `OpenFileChecking.isOpen` *must* return
   `true` when unsure; `BrowserDetecting.detect` never throws (failures become notices).
3. **No capability in the API that we never want to use.** `ProcessSignaling` has no "force kill";
   there is no API that deletes a path without a `TempItemCandidate` that went through the scan.
4. **Separation of UI and decisions.** The SwiftUI layer cannot accidentally bypass the rules: it
   has no file or process API to call.

## Persistence & privacy

- History: `~/Library/Application Support/DKProCleanup/history.json` (directory 0700, file 0600),
  capped at `CleanupPolicy.historyLimit` (50). A corrupt file is moved to `history.json.corrupt`.
- No network code, no analytics, no crash reporters. Window titles are never read.
