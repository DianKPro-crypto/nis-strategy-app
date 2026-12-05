import CleanupCore
import SwiftUI

// Review / confirmation — the safety heart of the app.
//
// Invariants:
//   • Only eligible items (scan.temp.candidates, scan.eligibleBrowsers) can be ticked; protected
//     items are listed read-only with their reason.
//   • Nothing happens on this screen except selection changes. The ONLY path to an action is the
//     destructive button of the confirmation dialog, which calls model.confirmCleanup().
//   • Esc / Annuler returns to the dashboard; nothing has been modified.

/// Derived, display-only data of one scan (computed once per review; sorting is cached).
final class ReviewCache: ObservableObject {
    enum TempSort: String, CaseIterable, Identifiable {
        case size
        case date
        var id: String { rawValue }
    }

    struct SkippedGroup: Identifiable {
        let code: SkipCode
        let total: Int
        let shown: [SkippedTempItem]
        var id: String { code.rawValue }
    }

    /// At most this many skipped temp rows are rendered (the counts stay exact).
    static let protectedDisplayLimit: Int = 200

    let eligibleBrowsers: [BrowserCandidate]
    let protectedBrowsers: [BrowserCandidate]
    let skippedGroups: [SkippedGroup]
    let skippedTotal: Int
    let skippedShown: Int
    let notices: [ScanNotice]
    let hasAgentNotice: Bool

    @Published var sort: TempSort = .size {
        didSet {
            if oldValue != sort { sortedTemp = ReviewCache.sorted(candidates, by: sort) }
        }
    }
    @Published private(set) var sortedTemp: [TempItemCandidate]

    private let candidates: [TempItemCandidate]

    init(scan: ScanResult) {
        self.candidates = scan.temp.candidates
        self.eligibleBrowsers = scan.eligibleBrowsers
        self.protectedBrowsers = scan.protectedBrowsers

        var seen: Set<ScanNoticeCode> = []
        var uniqueNotices: [ScanNotice] = []
        for notice in scan.notices where !seen.contains(notice.code) {
            seen.insert(notice.code)
            uniqueNotices.append(notice)
        }
        self.notices = uniqueNotices
        self.hasAgentNotice = seen.contains(.agentControlledPersonalBrowser)

        var buckets: [SkipCode: [SkippedTempItem]] = [:]
        for item in scan.temp.skipped {
            buckets[item.reason.code, default: []].append(item)
        }
        let orderedCodes: [SkipCode] = buckets.keys.sorted { (lhs: SkipCode, rhs: SkipCode) -> Bool in
            let left: Int = buckets[lhs]?.count ?? 0
            let right: Int = buckets[rhs]?.count ?? 0
            return left != right ? left > right : lhs.rawValue < rhs.rawValue
        }
        var budget: Int = ReviewCache.protectedDisplayLimit
        var groups: [SkippedGroup] = []
        for code in orderedCodes {
            let items: [SkippedTempItem] = (buckets[code] ?? []).sorted { $0.path < $1.path }
            let take: Int = max(0, min(budget, items.count))
            budget -= take
            groups.append(SkippedGroup(code: code, total: items.count, shown: Array(items.prefix(take))))
        }
        self.skippedGroups = groups
        self.skippedTotal = scan.temp.skipped.count
        self.skippedShown = ReviewCache.protectedDisplayLimit - budget

        self.sortedTemp = ReviewCache.sorted(scan.temp.candidates, by: .size)
    }

    static func sorted(_ items: [TempItemCandidate], by sort: TempSort) -> [TempItemCandidate] {
        switch sort {
        case .size:
            return items.sorted { (lhs: TempItemCandidate, rhs: TempItemCandidate) -> Bool in
                if lhs.allocatedBytes != rhs.allocatedBytes { return lhs.allocatedBytes > rhs.allocatedBytes }
                return lhs.path < rhs.path
            }
        case .date:
            return items.sorted { (lhs: TempItemCandidate, rhs: TempItemCandidate) -> Bool in
                if lhs.effectiveDate != rhs.effectiveDate { return lhs.effectiveDate < rhs.effectiveDate }
                return lhs.path < rhs.path
            }
        }
    }

    var protectedCount: Int { protectedBrowsers.count + skippedTotal }
    var isNothingEligible: Bool { candidates.isEmpty && eligibleBrowsers.isEmpty }
}

struct ReviewView: View {
    @ObservedObject var model: AppModel
    let scan: ScanResult

    @StateObject private var cache: ReviewCache
    @State private var isConfirmPresented: Bool = false
    @State private var isProtectedExpanded: Bool = false

    /// A scan older than this suggests a fresh analysis (activity and files may have changed).
    private static let staleAfter: TimeInterval = 10 * 60

    init(model: AppModel, scan: ScanResult) {
        self._model = ObservedObject(wrappedValue: model)
        self.scan = scan
        self._cache = StateObject(wrappedValue: ReviewCache(scan: scan))
    }

    var body: some View {
        VStack(spacing: 0) {
            ScrollView(.vertical) {
                LazyVStack(alignment: .leading, spacing: 0) {
                    header
                        .padding(.bottom, Theme.Spacing.l)

                    if !cache.notices.isEmpty {
                        NoticeBanner(notices: cache.notices)
                            .padding(.bottom, Theme.Spacing.m)
                    }

                    staleBanner

                    if cache.isNothingEligible {
                        emptyState
                            .padding(.bottom, Theme.Spacing.l)
                    } else {
                        if !cache.eligibleBrowsers.isEmpty {
                            browserSection
                                .padding(.bottom, Theme.Spacing.l)
                        }
                        if !cache.sortedTemp.isEmpty {
                            tempSectionHeader
                            ForEach(cache.sortedTemp) { (item: TempItemCandidate) in
                                TempItemRow(item: item, isSelected: tempBinding(item.id),
                                            referenceDate: scan.finishedAt)
                                    .background(Theme.Palette.surface)
                                    .overlay(alignment: .bottom) { rowSeparator }
                            }
                            sectionFooter
                                .padding(.bottom, Theme.Spacing.l)
                        }
                    }

                    protectedSection
                }
                .padding(.horizontal, Theme.Spacing.xl)
                .padding(.top, 40) // clears the hidden title bar
                .padding(.bottom, Theme.Spacing.l)
                .frame(maxWidth: 1000)
                .frame(maxWidth: .infinity)
            }
            .scrollIndicators(.automatic)

            bottomBar
        }
        .confirmationDialog(L("review.confirm.title"), isPresented: $isConfirmPresented,
                            titleVisibility: .visible) {
            Button(L("review.confirm.action"), role: .destructive) {
                // The only call site that acts on the system. confirmCleanup() re-checks the phase,
                // intersects the selection with what was proposed, and refuses an empty plan.
                if model.canConfirm(scan: scan) {
                    model.confirmCleanup()
                }
            }
            Button(L("common.cancel"), role: .cancel) {}
                .keyboardShortcut(.defaultAction) // Return never confirms a destructive action
        } message: {
            Text(confirmationMessage)
        }
    }

    // MARK: Header

    private var header: some View {
        let browserCount: Int = model.selectedBrowserCount(in: scan)
        let tempCount: Int = model.selectedTempCount(in: scan)
        let bytes: String = Formatting.bytes(model.selectedBytes(in: scan))

        return VStack(alignment: .leading, spacing: Theme.Spacing.s) {
            Eyebrow(text: L("review.eyebrow"))
            Text(L("review.title"))
                .font(Theme.Fonts.display)
                .accessibilityAddTraits(.isHeader)
            Text(L("review.subtitle"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: Theme.Spacing.s) {
                SummaryChip(text: LCount("review.chip.windows", browserCount), systemImage: "macwindow")
                SummaryChip(text: LCount("review.chip.temp", tempCount), systemImage: "doc")
                SummaryChip(text: L("review.chip.bytes", bytes), systemImage: "arrow.down.circle",
                            emphasized: true)
            }
            .padding(.top, Theme.Spacing.s)
            .accessibilityElement(children: .combine)
        }
    }

    @ViewBuilder
    private var staleBanner: some View {
        TimelineView(.periodic(from: Date(), by: 30)) { context in
            if context.date.timeIntervalSince(scan.finishedAt) > ReviewView.staleAfter {
                HStack(spacing: Theme.Spacing.m) {
                    Image(systemName: "clock.arrow.circlepath")
                        .foregroundStyle(Theme.Palette.gold)
                        .accessibilityHidden(true)
                    Text(L("review.stale.message"))
                        .font(Theme.Fonts.body)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Button(L("review.stale.rescan")) { rescan() }
                        .buttonStyle(SecondaryButtonStyle())
                }
                .padding(Theme.Spacing.m)
                .dkCard(elevated: true, padding: 0)
                .padding(.bottom, Theme.Spacing.m)
            }
        }
    }

    // MARK: Empty state

    private var emptyState: some View {
        VStack(spacing: Theme.Spacing.m) {
            Image(systemName: "checkmark.seal")
                .font(.system(size: 40, weight: .light))
                .foregroundStyle(Theme.Palette.gold)
                .accessibilityHidden(true)
            Text(L("review.empty.title"))
                .font(Theme.Fonts.title)
                .accessibilityAddTraits(.isHeader)
            Text(L("review.empty.message"))
                .font(Theme.Fonts.body)
                .foregroundStyle(Theme.Palette.textSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: 520)
        }
        .padding(.vertical, Theme.Spacing.xxl)
        .frame(maxWidth: .infinity)
        .dkCard(padding: Theme.Spacing.l)
        .accessibilityElement(children: .combine)
    }

    // MARK: Section 1 — test browsers

    private var browserSection: some View {
        let total: Int = cache.eligibleBrowsers.count
        let selected: Int = model.selectedBrowserCount(in: scan)
        return VStack(alignment: .leading, spacing: 0) {
            sectionHeader(title: L("review.browsers.title"),
                          subtitle: L("review.browsers.subtitle"),
                          selected: selected, total: total,
                          selectAll: { model.setAllBrowsers(true, in: scan) },
                          selectNone: { model.setAllBrowsers(false, in: scan) }) {
                EmptyView()
            }
            ForEach(cache.eligibleBrowsers) { (candidate: BrowserCandidate) in
                BrowserRow(candidate: candidate, isSelected: browserBinding(candidate.id))
                    .background(Theme.Palette.surface)
                    .overlay(alignment: .bottom) { rowSeparator }
            }
            sectionFooter
        }
    }

    // MARK: Section 2 — temporary files (rows are siblings in the LazyVStack, for performance)

    private var tempSectionHeader: some View {
        sectionHeader(title: L("review.temp.title"),
                      subtitle: L("review.temp.subtitle"),
                      selected: model.selectedTempCount(in: scan),
                      total: scan.temp.candidates.count,
                      selectAll: { model.setAllTemp(true, in: scan) },
                      selectNone: { model.setAllTemp(false, in: scan) }) {
            Picker(L("review.temp.sort"), selection: $cache.sort) {
                Text(L("review.temp.sort.size")).tag(ReviewCache.TempSort.size)
                Text(L("review.temp.sort.date")).tag(ReviewCache.TempSort.date)
            }
            .pickerStyle(.segmented)
            .fixedSize()
            .help(L("review.temp.sort.help"))
        }
    }

    private func sectionHeader<Accessory: View>(title: String, subtitle: String, selected: Int, total: Int,
                                                selectAll: @escaping () -> Void,
                                                selectNone: @escaping () -> Void,
                                                @ViewBuilder accessory: () -> Accessory) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline, spacing: Theme.Spacing.m) {
                Text(title)
                    .font(Theme.Fonts.title)
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: Theme.Spacing.s)
                Text(L("review.section.selectedCount", selected, total))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .monospacedDigit()
            }
            Text(subtitle)
                .font(Theme.Fonts.secondary)
                .foregroundStyle(Theme.Palette.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: Theme.Spacing.s) {
                Button(L("review.selectAll"), action: selectAll)
                    .buttonStyle(.link)
                    .disabled(selected == total)
                Text(verbatim: "·")
                    .foregroundStyle(Theme.Palette.textSecondary)
                    .accessibilityHidden(true)
                Button(L("review.selectNone"), action: selectNone)
                    .buttonStyle(.link)
                    .disabled(selected == 0)
                Spacer(minLength: Theme.Spacing.s)
                accessory()
            }
            .font(Theme.Fonts.secondary)
        }
        .padding(Theme.Spacing.m)
        .background(
            UnevenRoundedRectangle(topLeadingRadius: Theme.Radius.card, bottomLeadingRadius: 0,
                                   bottomTrailingRadius: 0, topTrailingRadius: Theme.Radius.card,
                                   style: .continuous)
                .fill(Theme.Palette.surfaceElevated)
        )
        .overlay(alignment: .bottom) { rowSeparator }
    }

    private var sectionFooter: some View {
        UnevenRoundedRectangle(topLeadingRadius: 0, bottomLeadingRadius: Theme.Radius.card,
                               bottomTrailingRadius: Theme.Radius.card, topTrailingRadius: 0,
                               style: .continuous)
            .fill(Theme.Palette.surface)
            .frame(height: 10)
            .accessibilityHidden(true)
    }

    private var rowSeparator: some View {
        Rectangle()
            .fill(Theme.Palette.hairline)
            .frame(height: 1)
            .accessibilityHidden(true)
    }

    // MARK: Section 3 — protected, never touched

    private var protectedSection: some View {
        DisclosureGroup(isExpanded: $isProtectedExpanded) {
            VStack(alignment: .leading, spacing: Theme.Spacing.s) {
                if cache.hasAgentNotice {
                    HStack(alignment: .top, spacing: 10) {
                        Image(systemName: CleanupText.noticeIcon(.agentControlledPersonalBrowser))
                            .foregroundStyle(Theme.Palette.gold)
                            .frame(width: 20)
                            .accessibilityHidden(true)
                        Text(CleanupText.notice(.agentControlledPersonalBrowser))
                            .font(Theme.Fonts.body)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.horizontal, Theme.Spacing.m)
                    .padding(.vertical, Theme.Spacing.s)
                    .accessibilityElement(children: .combine)
                }

                if !cache.protectedBrowsers.isEmpty {
                    groupTitle(L("review.protected.browsers", cache.protectedBrowsers.count))
                    ForEach(cache.protectedBrowsers) { (candidate: BrowserCandidate) in
                        ProtectedBrowserRow(candidate: candidate)
                    }
                }

                ForEach(cache.skippedGroups) { (group: ReviewCache.SkippedGroup) in
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .top, spacing: 8) {
                            Image(systemName: CleanupText.skipIcon(group.code))
                                .font(.system(size: 12, weight: .semibold))
                                .foregroundStyle(Theme.Palette.gold)
                                .frame(width: 20)
                                .accessibilityHidden(true)
                            Text(L("review.protected.group", CleanupText.skip(group.code), group.total))
                                .font(Theme.Fonts.bodyEmphasis)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .padding(.horizontal, Theme.Spacing.m)
                        .padding(.top, Theme.Spacing.s)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(.isHeader)

                        ForEach(group.shown) { (item: SkippedTempItem) in
                            SkippedTempRow(item: item)
                        }
                        if group.total > group.shown.count {
                            Text(LCount("review.protected.more", group.total - group.shown.count))
                                .font(Theme.Fonts.secondary)
                                .foregroundStyle(Theme.Palette.textSecondary)
                                .padding(.horizontal, Theme.Spacing.m)
                                .padding(.leading, 30)
                        }
                    }
                }

                if cache.skippedTotal > cache.skippedShown {
                    Text(L("review.protected.limit", ReviewCache.protectedDisplayLimit))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .padding(.horizontal, Theme.Spacing.m)
                }

                if cache.protectedCount == 0 && !cache.hasAgentNotice {
                    Text(L("review.protected.none"))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .padding(.horizontal, Theme.Spacing.m)
                }
            }
            .padding(.top, Theme.Spacing.s)
            .frame(maxWidth: .infinity, alignment: .leading)
        } label: {
            HStack(spacing: Theme.Spacing.s) {
                Image(systemName: "lock.shield")
                    .foregroundStyle(Theme.Palette.success)
                    .accessibilityHidden(true)
                Text(L("review.protected.title", cache.protectedCount))
                    .font(Theme.Fonts.cardTitle)
                    .foregroundStyle(Theme.Palette.textPrimary)
                    .monospacedDigit()
            }
            .accessibilityElement(children: .combine)
            .accessibilityHint(Text(L("review.protected.hint")))
        }
        .dkCard(padding: Theme.Spacing.m)
    }

    private func groupTitle(_ text: String) -> some View {
        Text(text)
            .font(Theme.Fonts.bodyEmphasis)
            .padding(.horizontal, Theme.Spacing.m)
            .padding(.top, Theme.Spacing.s)
            .accessibilityAddTraits(.isHeader)
    }

    // MARK: Bottom bar

    private var bottomBar: some View {
        HStack(spacing: Theme.Spacing.m) {
            HStack(spacing: 6) {
                Image(systemName: "lock.shield")
                    .foregroundStyle(Theme.Palette.gold)
                    .accessibilityHidden(true)
                Text(L("review.bottom.nothingYet"))
                    .font(Theme.Fonts.secondary)
                    .foregroundStyle(Theme.Palette.textSecondary)
            }
            .accessibilityElement(children: .combine)

            Spacer(minLength: Theme.Spacing.m)

            if cache.isNothingEligible {
                Button(L("common.backToDashboard")) { model.backToDashboard() }
                    .buttonStyle(GoldButtonStyle())
                    .keyboardShortcut(.cancelAction)
            } else {
                Button(L("common.cancel")) { model.backToDashboard() }
                    .buttonStyle(SecondaryButtonStyle())
                    .keyboardShortcut(.cancelAction)
                    .accessibilityHint(Text(L("review.cancel.hint")))
                Button {
                    isConfirmPresented = true
                } label: {
                    Label(L("review.cleanSelection"), systemImage: "sparkles")
                }
                .buttonStyle(GoldButtonStyle(minWidth: 200))
                .keyboardShortcut(.defaultAction)
                .disabled(!model.canConfirm(scan: scan))
                .accessibilityHint(Text(L("review.cleanSelection.hint")))
            }
        }
        .padding(.horizontal, Theme.Spacing.xl)
        .padding(.vertical, Theme.Spacing.m)
        .background(Theme.Palette.surface)
        .overlay(alignment: .top) { rowSeparator }
    }

    // MARK: Confirmation wording (exact counts at the moment the dialog opens)

    private var confirmationMessage: String {
        let tempCount: Int = model.selectedTempCount(in: scan)
        let browserCount: Int = model.selectedBrowserCount(in: scan)
        var lines: [String] = []
        if tempCount > 0 {
            lines.append(L("review.confirm.temp", LCount("review.confirm.tempItems", tempCount),
                           Formatting.bytes(model.selectedBytes(in: scan))))
        }
        if browserCount > 0 {
            lines.append(LCount("review.confirm.browsers", browserCount))
        }
        lines.append(L("review.confirm.protection"))
        if tempCount > 0 {
            lines.append(L("review.confirm.definitive"))
        }
        return lines.joined(separator: "\n\n")
    }

    // MARK: Selection bindings (only eligible IDs ever reach the model's selection sets)

    private func tempBinding(_ id: String) -> Binding<Bool> {
        let model: AppModel = self.model
        return Binding<Bool>(
            get: { model.isTempSelected(id) },
            set: { (newValue: Bool) in
                if newValue != model.isTempSelected(id) { model.toggleTemp(id) }
            }
        )
    }

    private func browserBinding(_ id: String) -> Binding<Bool> {
        let model: AppModel = self.model
        return Binding<Bool>(
            get: { model.isBrowserSelected(id) },
            set: { (newValue: Bool) in
                if newValue != model.isBrowserSelected(id) { model.toggleBrowser(id) }
            }
        )
    }

    private func rescan() {
        model.backToDashboard()
        model.startScan()
    }
}
