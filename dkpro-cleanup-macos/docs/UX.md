# UX

## Design principles

1. **Trust before speed.** The user must always know what will happen *before* it happens.
   Nothing is ever acted upon from the scan screen; every action goes through Review → Confirm.
2. **Transparency of protection.** Protected items are shown, not hidden, each with a plain-language
   reason ("Used less than 7 days ago", "Your personal browser", "Window in use", "Open in an app").
3. **Calm premium aesthetic.** DIAN K. PRO identity: deep black `#0B0B0C`, gold `#E3B34C` for
   primary actions and key figures, Playfair Display for titles, Inter (or the system font) for
   text. Generous spacing, few colours, no alarmist red except for genuine failures.
4. **French first, English available.** `CFBundleDevelopmentRegion = fr`, localizations `fr`, `en`.
   Wording is short, factual, non-technical; technical details are available on demand.
5. **Honest numbers.** The report shows what *actually* happened (freed bytes, closed, skipped),
   never estimates presented as results.
6. **Fail-safe defaults in the UI.** Eligible items are pre-selected only within the safe set;
   protected items cannot be selected; the default button of a destructive confirmation is
   *Cancel*-safe (Return confirms only after the summary is visible; Esc always cancels).

## Screens

| Screen | Content | Primary action |
|---|---|---|
| **Dashboard** | Logo, disk usage gauge (available / total), last cleanup summary, activity-observation status ("protection active for 12 min") | **Analyser** (Scan) |
| **Scanning** | Progress for temp files and browsers (indeterminate + counts), Cancel | Cancel |
| **Review** | Two sections: *Temporary files* (name, size, age, folder count) and *Automation browsers* (family, tool, headless/visible, start time). Each with a *Protected* disclosure listing items and reasons. Notices banner (AI-agent extensions, Safari info, partial process info, rejected root). Totals: reclaimable size, number of browsers. | **Nettoyer…** (opens confirmation) |
| **Confirmation sheet** | Exact summary: "Delete 42 items (1.2 GB) from your temporary folder and close 2 test browsers. Your personal browser and windows in use are protected. This cannot be undone." | Confirm / Cancel |
| **Executing** | Determinate progress (`ExecutionProgress.fraction`), current item label, Cancel (stops between items) | Cancel |
| **Report** | Freed space, disk after, browsers closed / not responding, skipped (with reasons), protected count, deselected count, top-5 memory apps, duration; failures listed | Export JSON / CSV, Done |
| **History** | Last 50 reports, newest first; detail view = Report | Export, Clear history (with confirmation) |
| **Settings / About** | Launch at login, menu-bar mode, language, version, copyright "© 2026 DIAN K. PRO — Designed for Those Who Cannot Fail", link to local documentation | — |

## Flows

### Main flow
Dashboard → **Analyser** → Scanning → Review → (adjust selection) → **Nettoyer…** →
Confirmation → Executing → Report → Done (back to Dashboard; report saved in History).

### Nothing to clean
Review shows an empty state: "Rien à nettoyer — tout est déjà propre" with the protected list
still accessible, and the AI-agent notice when relevant (explaining that agent windows in the
personal Chrome are intentionally kept).

### Cancellation
- During scan: returns to Dashboard, nothing changed.
- At confirmation: returns to Review, selection kept.
- During execution: finishes the current item safely, marks the rest *cancelled*, shows the Report.

### Changed since scan
If time passed between scan and confirmation, items that changed are reported as *skipped —
changed since scan* in the Report, never silently acted upon. If the scan is older than a few
minutes, the Review screen suggests rescanning.

## Accessibility

- All controls have VoiceOver labels and hints; protection reasons are read with the item.
- Full keyboard operation: Tab order, Space toggles selection, Return = default action, Esc closes
  sheets; `⌘R` rescan.
- Contrast: gold on black and white on black meet WCAG AA for text sizes used; no information
  conveyed by colour alone (icons + text for protected / eligible / failed).
- Respects Dynamic Type-like text scaling, *Increase Contrast*, *Reduce Motion* (no animated
  gauges), *Reduce Transparency*.
- Minimum text size ~13 pt for secondary text in the app; numbers use tabular figures.
- Light-appearance fallback keeps the brand black/gold for headers but ensures AA contrast.
