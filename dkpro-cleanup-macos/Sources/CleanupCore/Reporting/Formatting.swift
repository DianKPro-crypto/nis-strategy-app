import Foundation

/// Locale-aware formatting for the UI and the report.
public enum Formatting {

    public static func bytes(_ b: Int64) -> String {
        let formatter = ByteCountFormatter()
        formatter.countStyle = .file
        formatter.allowedUnits = .useAll
        formatter.includesUnit = true
        return formatter.string(fromByteCount: max(0, b))
    }

    /// e.g. "1 min 12 s" (fr) / "1m 12s" (en).
    public static func duration(_ t: TimeInterval, locale: Locale = .current) -> String {
        let seconds: TimeInterval = (t.isFinite && t > 0) ? t.rounded() : 0
        let formatter = DateComponentsFormatter()
        var calendar = Calendar.current
        calendar.locale = locale
        formatter.calendar = calendar
        formatter.unitsStyle = .abbreviated
        formatter.allowedUnits = seconds >= 3600 ? [.hour, .minute, .second] : [.minute, .second]
        formatter.zeroFormattingBehavior = seconds < 1 ? [.default] : [.dropAll]
        if let text = formatter.string(from: seconds), !text.isEmpty {
            return text
        }
        return "\(Int(seconds)) s"
    }

    /// Percentage with one decimal, e.g. "12.3%" (en) / "12,3 %" (fr). `p` is 0…100.
    public static func percent(_ p: Double, locale: Locale = .current) -> String {
        let value: Double = p.isFinite ? p : 0
        let formatter = NumberFormatter()
        formatter.locale = locale
        formatter.numberStyle = .percent
        formatter.minimumFractionDigits = 1
        formatter.maximumFractionDigits = 1
        return formatter.string(from: NSNumber(value: value / 100)) ?? String(format: "%.1f%%", value)
    }
}
