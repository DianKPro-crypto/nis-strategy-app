import Foundation

/// Localized string from Resources/<lang>.lproj/Localizable.strings (fr = default, en).
/// The resource bundle is resolved by `AppResources`, so this works both in the .app and with `swift run`.
func L(_ key: String) -> String {
    return NSLocalizedString(key, tableName: "Localizable", bundle: AppResources.bundle, comment: "")
}

/// Localized format string, e.g. L("dashboard.storage.available", free, total).
/// Use %@ for strings and %ld for Int in the .strings files.
func L(_ key: String, _ args: CVarArg...) -> String {
    let format: String = L(key)
    return String(format: format, locale: Locale.current, arguments: args)
}
