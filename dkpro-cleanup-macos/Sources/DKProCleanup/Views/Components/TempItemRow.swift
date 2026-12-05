import CleanupCore
import SwiftUI

/// One eligible temporary item on the review screen. The whole row is the checkbox's label,
/// so a click anywhere toggles it and VoiceOver reads a single, complete checkbox.
struct TempItemRow: View {
    let item: TempItemCandidate
    @Binding var isSelected: Bool
    /// Moment the decision was taken (scan time) — used for "Inactif depuis N jours".
    let referenceDate: Date

    var body: some View {
        let days: Int = CleanupText.inactiveDays(item, reference: referenceDate)
        let inactive: String = LCount("review.temp.inactiveDays", days)
        let size: String = Formatting.bytes(item.allocatedBytes)
        let modified: String = CleanupText.mediumDateTime(item.modificationDate)

        Toggle(isOn: $isSelected) {
            HStack(alignment: .center, spacing: 12) {
                Image(systemName: item.isDirectory ? "folder" : "doc")
                    .font(.system(size: 15, weight: .regular))
                    .foregroundStyle(Theme.Palette.gold)
                    .frame(width: 20)
                    .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: 3) {
                    HStack(spacing: Theme.Spacing.s) {
                        Text(item.name)
                            .font(Theme.Fonts.bodyEmphasis)
                            .foregroundStyle(Theme.Palette.textPrimary)
                            .lineLimit(1)
                            .truncationMode(.middle)
                        if item.isDirectory {
                            StatusBadge(text: LCount("review.temp.folderFiles", item.fileCount),
                                        kind: .neutral, systemImage: "folder")
                                .fixedSize()
                        }
                    }
                    Text(CleanupText.abbreviatedPath(item.path))
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .lineLimit(1)
                        .truncationMode(.middle)
                        .help(item.path)
                    HStack(spacing: 6) {
                        Image(systemName: "clock.badge.checkmark")
                            .font(.system(size: 11, weight: .semibold))
                            .accessibilityHidden(true)
                        Text(inactive)
                            .font(Theme.Fonts.secondary)
                    }
                    .foregroundStyle(Theme.Palette.success)
                }
                .frame(maxWidth: .infinity, alignment: .leading)

                VStack(alignment: .trailing, spacing: 3) {
                    Text(size)
                        .font(Theme.Fonts.bodyEmphasis)
                        .foregroundStyle(Theme.Palette.textPrimary)
                        .monospacedDigit()
                    Text(modified)
                        .font(Theme.Fonts.secondary)
                        .foregroundStyle(Theme.Palette.textSecondary)
                        .monospacedDigit()
                }
                .fixedSize()
            }
            .padding(.leading, 4)
            .contentShape(Rectangle())
        }
        .toggleStyle(.checkbox)
        .padding(.vertical, 10)
        .padding(.horizontal, Theme.Spacing.m)
        .accessibilityLabel(Text(L("review.temp.row.a11y",
                                   item.name, size, inactive, modified, item.path)))
        .accessibilityHint(Text(L("review.row.toggle.hint")))
    }
}
