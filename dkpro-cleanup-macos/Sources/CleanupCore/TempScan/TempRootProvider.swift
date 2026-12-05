import Foundation
import Darwin

// MARK: - Authorized temp roots
//
// A root is the ONLY place where anything may ever be deleted. Validation is strict and
// fail-safe: whenever a check cannot be performed, the root is rejected.

/// The current user's `$TMPDIR` (confstr `_CS_DARWIN_USER_TEMP_DIR`, fallback `NSTemporaryDirectory()`).
/// Accepted only if: absolute, realpath under "/private/var/folders/", a real directory (not a
/// symlink), owned by the current uid, not "/" and not on the denylist.
public struct UserTempRootProvider: TempRootProviding {
    public init() {}

    public func authorizedRoots() -> (roots: [String], rejected: [SkippedTempItem]) {
        let candidate: String = PosixFS.confstrString(_CS_DARWIN_USER_TEMP_DIR) ?? NSTemporaryDirectory()
        switch TempRootValidation.validate(candidate, requireUserTempPrefix: true) {
        case .success(let root):
            return ([root], [])
        case .failure(let reason):
            return ([], [SkippedTempItem(path: candidate, reason: reason)])
        }
    }
}

/// Explicit list of roots — for tests and for future folders explicitly authorized by the user.
/// Each root is realpath'd and accepted only if it is a directory, the given path is not itself a
/// symlink, it is owned by the current uid and it is neither on nor an ancestor of the denylist
/// ("/", "/System", "/Library", "/Users", "/Applications", "/private/var", home, ~/Documents,
/// ~/Desktop, ~/Downloads, ~/Pictures, ~/Library itself, …).
public struct FixedTempRootProvider: TempRootProviding {
    public let roots: [String]
    public init(roots: [String]) { self.roots = roots }

    public func authorizedRoots() -> (roots: [String], rejected: [SkippedTempItem]) {
        var accepted: [String] = []
        var rejected: [SkippedTempItem] = []
        for candidate in roots {
            switch TempRootValidation.validate(candidate, requireUserTempPrefix: false) {
            case .success(let root):
                if !accepted.contains(where: { PosixFS.bytesEqual($0, root) }) { accepted.append(root) }
            case .failure(let reason):
                rejected.append(SkippedTempItem(path: candidate, reason: reason))
            }
        }
        return (accepted, rejected)
    }
}

// MARK: - Shared validation

enum TempRootValidation {
    static let userTempPrefix = "/private/var/folders/"

    /// Returns the resolved root (no trailing slash) or a `.rootNotAuthorized` reason.
    static func validate(_ original: String, requireUserTempPrefix: Bool) -> Result<String, SkipReason> {
        func reject(_ detail: String) -> Result<String, SkipReason> {
            .failure(SkipReason(.rootNotAuthorized, detail: detail))
        }
        let trimmed = PosixFS.stripTrailingSlashes(original)
        guard trimmed.hasPrefix("/") else { return reject("not an absolute path") }
        guard trimmed != "/" else { return reject("filesystem root") }

        // The given path itself must not be a symlink (intermediate system links such as /var are
        // resolved by realpath below).
        switch PosixFS.statNoFollow(path: trimmed) {
        case .failure(let e): return reject("lstat failed: \(e.message)")
        case .success(let st):
            if st.kind == .symlink { return reject("root is a symbolic link") }
        }

        guard let real = PosixFS.realPath(trimmed) else { return reject("realpath failed") }
        let resolved = PosixFS.stripTrailingSlashes(real)
        guard resolved.hasPrefix("/"), resolved != "/" else { return reject("resolves to filesystem root") }

        switch PosixFS.statNoFollow(path: resolved) {
        case .failure(let e): return reject("lstat failed after resolution: \(e.message)")
        case .success(let st):
            if st.kind != .directory { return reject("not a directory (\(st.kind.rawValue))") }
            if st.uid != getuid() { return reject("not owned by current user (uid \(st.uid))") }
        }

        if requireUserTempPrefix && !PosixFS.isStrictlyInside(resolved, root: "/private/var/folders") {
            return reject("outside /private/var/folders/")
        }
        if isDenied(resolved) { return reject("protected location") }
        return .success(resolved)
    }

    /// True if `root` equals a denylisted location or is an ancestor of one.
    static func isDenied(_ root: String) -> Bool {
        let r = PosixFS.stripTrailingSlashes(root)
        if r == "/" || r.isEmpty { return true }
        for denied in deniedPaths() {
            if PosixFS.bytesEqual(denied, r) || PosixFS.isStrictlyInside(denied, root: r) { return true }
        }
        return false
    }

    static func deniedPaths() -> [String] {
        var raw: [String] = [
            "/", "/System", "/Library", "/Users", "/Applications", "/private", "/private/var", "/var",
            "/private/var/folders", "/private/etc", "/etc", "/private/tmp", "/tmp", "/usr", "/bin", "/sbin",
            "/opt", "/Volumes", "/cores", "/dev", "/Network",
        ]
        var homes: [String] = [NSHomeDirectory(), FileManager.default.homeDirectoryForCurrentUser.path]
        homes = homes.filter { $0.hasPrefix("/") && $0 != "/" }
        let homeChildren = ["Documents", "Desktop", "Downloads", "Pictures", "Movies", "Music", "Public",
                            "Library", "Library/Mobile Documents", "Library/CloudStorage"]
        for home in homes {
            raw.append(home)
            for child in homeChildren { raw.append(home + "/" + child) }
        }
        // The per-user cache dir (sibling of $TMPDIR) — denying it also denies their common parent.
        if let cache = PosixFS.confstrString(_CS_DARWIN_USER_CACHE_DIR) { raw.append(cache) }

        var result: [String] = []
        for p in raw {
            let trimmed = PosixFS.stripTrailingSlashes(p)
            result.append(trimmed)
            if let real = PosixFS.realPath(trimmed) {
                let r = PosixFS.stripTrailingSlashes(real)
                if !PosixFS.bytesEqual(r, trimmed) { result.append(r) }
            }
        }
        return result
    }
}
