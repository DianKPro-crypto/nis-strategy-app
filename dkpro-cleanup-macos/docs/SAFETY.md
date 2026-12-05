# Safety model

DIAN K. PRO Cleanup deletes files and terminates processes. It is treated as **safety-critical**:
a false positive (deleting a file in use, closing the user's own browser) is far worse than a
false negative (leaving some garbage behind). Every rule below follows one principle:

> **If in doubt, protect.** Whenever a check cannot be performed or gives an unexpected answer,
> the item is skipped with an explicit `SkipReason`, and the report says so.

## Non-negotiable rules

1. The scan is **read-only**. It produces candidates, never actions.
2. Nothing is deleted or closed without an **explicit confirmation** in the UI; the executor only
   acts on a `CleanupPlan` built from the user's selection.
3. Every item is **re-validated from scratch** immediately before acting.
4. Deletion happens **only inside the authorized temp root** (the current user's `$TMPDIR`), never
   on the root itself, never via a symlink.
5. Temp eligibility: `now − max(mtime, ctime) > 7 × 24 h`, **strictly**. Exactly 7 days is kept.
   Implemented as `effective + threshold < now` (exact in floating point); the threshold can never
   be configured below the policy value.
6. Browsers: only **reliably identified automation instances**, `SIGTERM` only, never `SIGKILL`,
   never force-quit, never the personal browser, never the frontmost or recently active one.
   Safari automation is information only.
7. No shell (`Process`/`NSTask` running `ps`, `kill`, `rm`…), no network, no telemetry, no root.

## Threat model & controls

| # | Threat / failure mode | Control | Where |
|---|---|---|---|
| T1 | **Symlink attack**: an entry in `$TMPDIR` is (or is swapped for) a symlink to `~/Documents` or `/` | Symlinks are never followed nor deleted (`SkipCode.symlink`). All traversal is fd-relative: each component opened with `openat(…, O_NOFOLLOW \| O_DIRECTORY)`, entries inspected with `fstatat(…, AT_SYMLINK_NOFOLLOW)`, removal with `unlinkat(dirfd, name, …)`. A symlinked directory is never traversed. | `PosixFS`, `TempFileScanner`, `SafeRemover` |
| T2 | **TOCTOU**: the file changes between scan and deletion (replaced, renamed, re-written, re-opened) | At removal time: same **device + inode** as at scan, same type, still owned, flag-free, **fresh** mtime/ctime still strictly older than 7 days, not open (fresh open-file index). Any mismatch → `.skipped(.changedSinceScan)` or the specific reason. | `SafeRemover` |
| T3 | Path escape (`..`, empty components, root itself, other volume) | Candidate path must be *strictly* inside its root, components validated byte-wise; `.`/`..`/empty rejected (`outsideAuthorizedRoot`). The root is never removed. Entries on another device are skipped (`crossesDevice`). | `SafeRemover.relativeComponents`, `TempEligibility` |
| T4 | Unauthorized root (misconfigured `$TMPDIR`, symlinked root, home folder) | `UserTempRootProvider`: path from `confstr(_CS_DARWIN_USER_TEMP_DIR)`, must `realpath` under `/private/var/folders/`, be a real directory owned by the uid, not on the denylist (`/`, `/System`, `/Users`, home, `~/Documents`, …). Otherwise rejected (`rootNotAuthorized` + `tempRootRejected` notice) and nothing is scanned. | `TempRootProvider` |
| T5 | Deleting a file **in use** (live sockets, lock files, `ccd-ssh.501`, caches) | Non-regular files (sockets, FIFOs, devices) are skipped (`unsupportedFileType`). Open-file index from libproc: every vnode fd path and every process cwd of the user's processes; a directory that contains an open file or a cwd is protected. If any of the user's live processes cannot be inspected, the index switches to "unknown" mode where **everything counts as open**. | `OpenFileIndex` |
| T6 | Files of other users / system-protected files | Owner uid ≠ current uid → `notOwnedByUser`. `UF_IMMUTABLE`, `UF_APPEND`, `SF_IMMUTABLE`, `SF_APPEND`, `SF_RESTRICTED`, `SF_NOUNLINK` → `protectedFlag`. | `TempEligibility` |
| T7 | Partially eligible directory | A directory is a single candidate only if **all** of its content is eligible. Otherwise only its eligible descendants are proposed. At removal, bottom-up deletion re-validates each entry; ineligible entries stay, the directory is removed only if it became empty (`partiallyDeleted`). | `TempFileScanner`, `SafeRemover` |
| T8 | **PID reuse**: the automation browser exits and its PID is reused by another process (e.g. the user's Chrome) | Candidate identity = PID **+ process start time** (±1 s) **+ fingerprint** (hash of executable path, arguments, start time). Before signalling, the closer takes a fresh process snapshot, re-runs the classifier and requires a match on all three. Mismatch → no signal. | `BrowserCloser`, `BrowserFingerprint` |
| T9 | **Closing the window the user is working in** | Fresh `ActivityState` at close time: an instance whose main or helper PID is frontmost → `activelyUsed`; activated within the last 5 min → `recentlyActive`; visible windows while the monitor has observed less than 5 min → `activityUnknown`. When DK Pro Cleanup itself is frontmost, the previously frontmost app is treated as frontmost. | `BrowserClassifier`, `WorkspaceActivityMonitor` |
| T10 | **Closing the personal browser** | An instance with no automation signal, a default/personal profile (`~/Library/Application Support/Google/Chrome`, …) or a custom non-temporary profile with a standard binary is `personal`/`ambiguous` and protected. Weak signals only (e.g. `--remote-debugging-port` on its own) → `ambiguousAutomation`. An instance becomes eligible only if it runs on a **temporary profile or a testing binary** (ms-playwright, Chrome for Testing, puppeteer cache, headless shell) AND carries a strong signal (`--enable-automation`, `--remote-debugging-pipe`, testing binary, chromedriver/msedgedriver/geckodriver parent, `-marionette`, Playwright juggler) — or a temporary profile combined with `--remote-debugging-port` / `--headless`. | `BrowserClassifier`, `BrowserCatalog` |
| T11 | **AI agents driving the personal browser** via extensions (Claude, ChatGPT for Chrome native-messaging hosts) | These windows are technically part of the personal Chrome process tree and **cannot be told apart** from the user's own tabs. They stay protected; the scan emits the `agentControlledPersonalBrowser` notice naming the native-messaging hosts (`chrome-native-host`, …) so the user understands why nothing is proposed. | `BrowserClassifier` |
| T12 | Non-browsers mistaken for browsers (Electron apps with `--type=renderer --user-data-dir=…`, PWA shims `app_mode_loader`, Chrome helpers) | Only known **main** browser executables are roots; helpers (`--type=…`) are grouped under their main process; `app_mode_loader` and Electron apps are not browsers. | `BrowserCatalog.isMainBrowserProcess` |
| T13 | Safari automation (WebDriver, XPC WebKit services) | Reported only (`safariInfoOnly` + `safariAutomationDetected` notice), never acted upon. | `BrowserClassifier` |
| T14 | Forceful termination causing data loss | `ProcessSignaling` exposes only `requestTermination` (SIGTERM) and `isAlive` (`kill(pid, 0)`). After the grace period (5 s) a still-alive instance is reported `notResponding`, **never** killed. Only the main process is signalled; helpers exit with it. | `POSIXProcessSignaler`, `BrowserCloser` |
| T15 | Command injection / shell surprises | No shell, no `Process`, no `NSTask`. Processes are listed with `sysctl(KERN_PROC_UID)` and `KERN_PROCARGS2`, files are handled with POSIX calls. | whole core |
| T16 | Data exfiltration / privacy | No network code, no telemetry. Window **titles are never read** (only `kCGWindowOwnerPID` and `kCGWindowLayer`). History stored locally with 0600 permissions. Exports only where the user chooses. | `WorkspaceActivityMonitor`, `HistoryStore` |
| T17 | Privilege misuse | Runs as the user, never asks for admin rights, no helper tool, no setuid. | packaging |
| T18 | Cancellation mid-run | Cancellation is checked between items; remaining items are reported `.skipped(.cancelled)`; an item already being processed finishes its own safe sequence. | `CleanupExecutor` |
| T19 | Runaway scan (huge trees) | Depth limit (64) and entry limit (200 000); exceeding them is fail-safe (content left in place, reported). | `TempFileScanner` |

## Open-file check: scope and limit

The check inspects **the current user's processes** only (libproc: `proc_listpids`, `proc_pidinfo` with
`PROC_PIDLISTFDS` for vnode file descriptors and `PROC_PIDVNODEPATHINFO` for the cwd). Processes of other users and root processes cannot be inspected without
privileges. This is acceptable for the only authorized root, `$TMPDIR`, which is per-user (`0700`):
other users cannot normally create or open files there. Files that are only memory-mapped (fd
already closed) are not detected; this is why the 7-day age rule (on both `mtime` and `ctime`) is
the primary guard and the open-file check is a second layer.

## Why the app is not sandboxed

The **App Sandbox** forbids reading other processes' arguments (`KERN_PROCARGS2`) and their
open-file tables (libproc), and restricts signalling processes not launched by the app. Those
are exactly the signals required to tell an automation browser from the user's own browser
reliably and to know whether a temp file is open. A sandboxed build would have to guess, which
violates the fail-safe principle. Therefore:

- the app is signed with the **Hardened Runtime** (`--options runtime`), with an **empty
  entitlements file** — no `com.apple.security.cs.*` exceptions (no JIT, no unsigned memory, no
  DYLD environment variables, no library-validation bypass);
- it is distributed outside the Mac App Store (DMG; Developer ID + notarization once available).

## Permissions needed

**None.**

- No Accessibility (no UI scripting, no AppleEvents to browsers).
- No Screen Recording (window titles are never read; on-screen window counts by owner PID are
  available without it).
- No Full Disk Access (only `$TMPDIR` is scanned).
- No Automation (AppleScript) permission.
- No administrator password.

## Audit trail

Every selected item yields exactly one `ItemResult` with its `ItemOutcome`, including skip
reasons with technical detail. The `CleanupReport` keeps the full trail and is stored locally and
exportable (JSON/CSV).
