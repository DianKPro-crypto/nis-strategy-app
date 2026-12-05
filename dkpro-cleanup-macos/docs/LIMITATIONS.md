# Known limitations

These are deliberate trade-offs in favour of safety, or technical limits of macOS. They are stated
honestly so that results are never over-promised.

1. **AI-agent windows inside the personal Chrome cannot be distinguished.** Agents such as Claude
   in Chrome or ChatGPT for Chrome drive the user's *personal* Chrome through an extension and a
   native-messaging host (`chrome-native-host chrome-extension://…`). Their windows belong to the
   same process as the user's own tabs, launched with no flags and the default profile. Closing
   them would mean closing the user's browser, so they are always **protected**; the scan shows the
   *agentControlledPersonalBrowser* notice. Close those windows manually, or ask the agent to.
   On the reference Mac, no separate automation instance was running at capture time: in that
   situation the app correctly proposes **no** browser to close.
2. **Safari automation is information only.** Safari WebDriver sessions run in Safari's own
   processes and WebKit XPC services; they cannot be closed without risking the user's Safari.
3. **Open-file check limited to the user's processes.** Root and other users' processes cannot be
   inspected without privileges. Acceptable for the per-user `$TMPDIR`, but it is a limit.
   Memory-mapped files whose descriptor was closed are not detected either; the 7-day age rule on
   both `mtime` and `ctime` remains the primary guard.
4. **Activity history needs the app running for ≥ 5 minutes.** "Recently active" protection relies
   on observing app activations. During the first 5 minutes after launch, visible automation
   windows are protected as *activity unknown*. Keep the app running in the menu bar and enable
   *Launch at login* for best results. Headless instances (no window) are not affected.
5. **Memory measurement excludes protected processes.** The memory section uses the physical
   footprint (as Activity Monitor) of processes readable by the user; root and other users'
   processes are skipped and the report is marked *partial*.
6. **Gains may be modest.** macOS already purges `$TMPDIR` periodically (and on reboot for some
   items). The space reclaimed is often small; the main value is the safe closing of forgotten
   test browsers and the transparent report.
7. **Only `$TMPDIR` is scanned.** `/tmp`, caches, `~/Library/Caches`, Xcode DerivedData, etc. are
   out of scope by design.
8. **Directories that contain any ineligible entry** are not proposed as a whole; only eligible
   descendants are, and removal may end as *partially deleted*.
9. **Non-responding browsers are not killed.** After 5 s without exiting, an instance is reported
   *not responding*; the user decides what to do.
10. **Not notarized yet.** Without a paid Apple Developer account, the first launch needs
    "Open Anyway" (see [PACKAGING.md](PACKAGING.md)).
11. **No vector logo yet.** Logos and the app icon are rendered from the provided PNG artwork; a
    vector (SVG/PDF) master would improve sharpness at large sizes.
12. **Browser catalogue is finite.** Unknown browsers or exotic automation stacks are not
    recognised and therefore stay untouched (fail-safe), which can lead to false negatives.
