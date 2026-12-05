import SwiftUI

extension Color {
    /// sRGB colour from a 0xRRGGBB literal.
    init(hex: UInt32, opacity: Double = 1) {
        let red: Double = Double((hex >> 16) & 0xFF) / 255.0
        let green: Double = Double((hex >> 8) & 0xFF) / 255.0
        let blue: Double = Double(hex & 0xFF) / 255.0
        self.init(.sRGB, red: red, green: green, blue: blue, opacity: opacity)
    }
}

/// DIAN K. PRO design tokens. Dark UI only.
enum Theme {
    enum Palette {
        static let background: Color = Color(hex: 0x0B0B0C)
        static let surface: Color = Color(hex: 0x141416)
        static let surfaceElevated: Color = Color(hex: 0x1B1B1E)
        static let gold: Color = Color(hex: 0xE3B34C)
        static let goldLight: Color = Color(hex: 0xF0C866)
        static let goldDeep: Color = Color(hex: 0xC9962F)
        static let hairline: Color = Color(hex: 0xE3B34C, opacity: 0.18)
        static let textPrimary: Color = Color(hex: 0xF5F2EA)
        /// ≈ 9.9:1 on #0B0B0C (WCAG AA/AAA).
        static let textSecondary: Color = Color(hex: 0xB9B4A8)
        static let onGold: Color = Color(hex: 0x0B0B0C)
        static let danger: Color = Color(hex: 0xE5735C)
        static let success: Color = Color(hex: 0x7FC79A)
        static let track: Color = Color(hex: 0xF5F2EA, opacity: 0.10)

        static let goldGradient: LinearGradient = LinearGradient(
            colors: [Color(hex: 0xF0C866), Color(hex: 0xC9962F)],
            startPoint: .top, endPoint: .bottom)
    }

    enum Fonts {
        static let display: Font = Font.system(.largeTitle, design: .serif).weight(.semibold)
        static let displayNumber: Font = Font.system(size: 40, weight: .semibold, design: .serif)
        static let title: Font = Font.system(.title2, design: .serif).weight(.semibold)
        static let cardTitle: Font = Font.system(size: 15, weight: .semibold, design: .serif)
        static let heroButton: Font = Font.system(size: 30, weight: .semibold, design: .serif)
        static let body: Font = Font.system(size: 13)
        static let bodyEmphasis: Font = Font.system(size: 13, weight: .semibold)
        static let secondary: Font = Font.system(size: 12)
        static let eyebrow: Font = Font.system(size: 12, weight: .semibold)
        static let button: Font = Font.system(size: 14, weight: .semibold)
    }

    /// 8 pt grid.
    enum Spacing {
        static let xs: CGFloat = 4
        static let s: CGFloat = 8
        static let m: CGFloat = 16
        static let l: CGFloat = 24
        static let xl: CGFloat = 32
        static let xxl: CGFloat = 48
    }

    enum Radius {
        static let card: CGFloat = 16
        static let control: CGFloat = 14
        static let large: CGFloat = 18
    }
}

// MARK: - Button styles

/// Primary action: gold gradient, dark text, very soft gold shadow, pressed state and focus ring.
struct GoldButtonStyle: ButtonStyle {
    var minWidth: CGFloat = 160

    func makeBody(configuration: Configuration) -> some View {
        GoldButtonBody(configuration: configuration, minWidth: minWidth)
    }

    private struct GoldButtonBody: View {
        let configuration: ButtonStyleConfiguration
        let minWidth: CGFloat
        @Environment(\.isEnabled) private var isEnabled: Bool
        @Environment(\.isFocused) private var isFocused: Bool

        var body: some View {
            configuration.label
                .font(Theme.Fonts.button)
                .foregroundStyle(Theme.Palette.onGold)
                .padding(.horizontal, Theme.Spacing.l)
                .padding(.vertical, 12)
                .frame(minWidth: minWidth)
                .background(
                    RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                        .fill(Theme.Palette.goldGradient)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.Radius.control + 3, style: .continuous)
                        .strokeBorder(Theme.Palette.goldLight.opacity(isFocused ? 0.9 : 0), lineWidth: 2)
                        .padding(-4)
                )
                .shadow(color: Theme.Palette.gold.opacity(isEnabled ? 0.18 : 0), radius: 14, x: 0, y: 4)
                .opacity(isEnabled ? (configuration.isPressed ? 0.85 : 1) : 0.45)
                .scaleEffect(configuration.isPressed ? 0.98 : 1)
                .contentShape(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous))
        }
    }
}

/// The large circular hero button of the dashboard.
struct GoldCircleButtonStyle: ButtonStyle {
    var diameter: CGFloat = 200

    func makeBody(configuration: Configuration) -> some View {
        GoldCircleBody(configuration: configuration, diameter: diameter)
    }

    private struct GoldCircleBody: View {
        let configuration: ButtonStyleConfiguration
        let diameter: CGFloat
        @Environment(\.isEnabled) private var isEnabled: Bool
        @Environment(\.isFocused) private var isFocused: Bool

        var body: some View {
            configuration.label
                .foregroundStyle(Theme.Palette.onGold)
                .frame(width: diameter, height: diameter)
                .background(Circle().fill(Theme.Palette.goldGradient))
                .overlay(Circle().strokeBorder(Color.white.opacity(0.18), lineWidth: 1).padding(1))
                .overlay(
                    Circle()
                        .strokeBorder(Theme.Palette.goldLight.opacity(isFocused ? 0.9 : 0), lineWidth: 2)
                        .padding(-6)
                )
                .background(
                    Circle()
                        .strokeBorder(Theme.Palette.hairline, lineWidth: 1)
                        .padding(-14)
                )
                .shadow(color: Theme.Palette.gold.opacity(isEnabled ? 0.20 : 0), radius: 24, x: 0, y: 8)
                .opacity(isEnabled ? (configuration.isPressed ? 0.88 : 1) : 0.45)
                .scaleEffect(configuration.isPressed ? 0.98 : 1)
                .contentShape(Circle())
        }
    }
}

/// Secondary action: quiet surface, hairline gold border, primary text.
struct SecondaryButtonStyle: ButtonStyle {
    var tint: Color = Theme.Palette.textPrimary

    func makeBody(configuration: Configuration) -> some View {
        SecondaryButtonBody(configuration: configuration, tint: tint)
    }

    private struct SecondaryButtonBody: View {
        let configuration: ButtonStyleConfiguration
        let tint: Color
        @Environment(\.isEnabled) private var isEnabled: Bool
        @Environment(\.isFocused) private var isFocused: Bool

        var body: some View {
            configuration.label
                .font(Theme.Fonts.bodyEmphasis)
                .foregroundStyle(tint)
                .padding(.horizontal, Theme.Spacing.m)
                .padding(.vertical, 9)
                .background(
                    RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                        .fill(configuration.isPressed ? Theme.Palette.surfaceElevated.opacity(0.7)
                                                      : Theme.Palette.surfaceElevated)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous)
                        .strokeBorder(isFocused ? Theme.Palette.gold.opacity(0.8) : Theme.Palette.hairline,
                                      lineWidth: isFocused ? 2 : 1)
                )
                .opacity(isEnabled ? 1 : 0.45)
                .contentShape(RoundedRectangle(cornerRadius: Theme.Radius.control, style: .continuous))
        }
    }
}

// MARK: - Card

struct CardModifier: ViewModifier {
    var elevated: Bool = false
    var padding: CGFloat = Theme.Spacing.l

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous)
                    .fill(elevated ? Theme.Palette.surfaceElevated : Theme.Palette.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: Theme.Radius.card, style: .continuous)
                    .strokeBorder(Theme.Palette.hairline, lineWidth: 1)
            )
    }
}

extension View {
    func dkCard(elevated: Bool = false, padding: CGFloat = Theme.Spacing.l) -> some View {
        modifier(CardModifier(elevated: elevated, padding: padding))
    }

    /// Animation that is dropped entirely when Reduce Motion is on.
    func dkAnimation<V: Equatable>(_ animation: Animation?, value: V, reduceMotion: Bool) -> some View {
        self.animation(reduceMotion ? nil : animation, value: value)
    }
}

// MARK: - Status badge

struct StatusBadge: View {
    enum Kind {
        case success, danger, gold, neutral

        var color: Color {
            switch self {
            case .success: return Theme.Palette.success
            case .danger: return Theme.Palette.danger
            case .gold: return Theme.Palette.gold
            case .neutral: return Theme.Palette.textSecondary
            }
        }
    }

    let text: String
    var kind: Kind = .neutral
    var systemImage: String? = nil

    var body: some View {
        HStack(spacing: 6) {
            if let systemImage = systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: 11, weight: .semibold))
                    .accessibilityHidden(true)
            }
            Text(text)
                .font(Theme.Fonts.eyebrow)
        }
        .foregroundStyle(kind.color)
        .padding(.horizontal, 10)
        .padding(.vertical, 4)
        .background(Capsule().fill(kind.color.opacity(0.12)))
        .overlay(Capsule().strokeBorder(kind.color.opacity(0.35), lineWidth: 1))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(text))
    }
}

// MARK: - Thin progress bar

/// Elegant thin bar (0…1). Used for storage, memory and execution progress.
struct ThinProgressBar: View {
    let fraction: Double
    var height: CGFloat = 6
    var fill: Color = Theme.Palette.gold

    var body: some View {
        GeometryReader { proxy in
            let clamped: Double = min(max(fraction.isFinite ? fraction : 0, 0), 1)
            ZStack(alignment: .leading) {
                Capsule().fill(Theme.Palette.track)
                Capsule()
                    .fill(fill)
                    .frame(width: max(clamped > 0 ? height : 0, proxy.size.width * CGFloat(clamped)))
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }
}

/// Section eyebrow (small caps-like label in gold).
struct Eyebrow: View {
    let text: String

    var body: some View {
        Text(text.uppercased())
            .font(Theme.Fonts.eyebrow)
            .tracking(1.2)
            .foregroundStyle(Theme.Palette.gold)
    }
}
