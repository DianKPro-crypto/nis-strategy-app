import Foundation
import Darwin

// MARK: - Low-level POSIX helpers (shared by the temp scanner and the safe remover)
//
// Rules enforced here:
//  • nothing in this file ever follows a symbolic link (lstat / fstatat(AT_SYMLINK_NOFOLLOW) /
//    open(O_NOFOLLOW) only);
//  • directory traversal is fd-relative (openat / fstatat / unlinkat) so a path component cannot be
//    swapped for a symlink between two checks;
//  • every failure is reported as a value (`Result`), never as a crash.

/// errno captured right after a failing call.
public struct PosixError: Error, Sendable, Equatable {
    public let code: Int32
    public init(code: Int32) { self.code = code }
    /// Captures the current `errno`.
    public static func current() -> PosixError { PosixError(code: errno) }
    public var message: String { String(cString: strerror(code)) }
}

/// File type derived from `st_mode & S_IFMT`.
public enum PosixFileKind: String, Sendable, Equatable {
    case regular, directory, symlink, socket, fifo, characterDevice, blockDevice, other
}

/// Snapshot of `struct stat`, read WITHOUT following symlinks.
public struct FileStat: Sendable, Equatable {
    public let mode: UInt16
    public let uid: UInt32
    public let flags: UInt32
    public let size: Int64
    /// `st_blocks` (512-byte units).
    public let blocks: Int64
    public let dev: UInt64
    public let ino: UInt64
    public let linkCount: UInt32
    public let mtime: Date
    public let ctime: Date

    public init(mode: UInt16, uid: UInt32, flags: UInt32, size: Int64, blocks: Int64, dev: UInt64, ino: UInt64,
                linkCount: UInt32, mtime: Date, ctime: Date) {
        self.mode = mode; self.uid = uid; self.flags = flags; self.size = size; self.blocks = blocks
        self.dev = dev; self.ino = ino; self.linkCount = linkCount; self.mtime = mtime; self.ctime = ctime
    }

    public init(raw st: stat) {
        self.mode = UInt16(st.st_mode)
        self.uid = UInt32(st.st_uid)
        self.flags = UInt32(st.st_flags)
        self.size = Int64(st.st_size)
        self.blocks = Int64(st.st_blocks)
        self.dev = UInt64(UInt32(bitPattern: Int32(st.st_dev)))
        self.ino = UInt64(st.st_ino)
        self.linkCount = UInt32(st.st_nlink)
        self.mtime = PosixFS.date(from: st.st_mtimespec)
        self.ctime = PosixFS.date(from: st.st_ctimespec)
    }

    /// On-disk size = st_blocks × 512.
    public var allocatedBytes: Int64 { blocks > 0 ? blocks &* 512 : 0 }

    /// max(mtime, ctime): the date used for the age decision. ctime cannot be set from user space,
    /// so a file whose mtime was faked into the past is still considered recent.
    public var effectiveDate: Date { max(mtime, ctime) }

    public var kind: PosixFileKind {
        switch mode & 0o170000 {
        case 0o100000: return .regular
        case 0o040000: return .directory
        case 0o120000: return .symlink
        case 0o140000: return .socket
        case 0o010000: return .fifo
        case 0o020000: return .characterDevice
        case 0o060000: return .blockDevice
        default: return .other
        }
    }

    /// True if any immutable / append-only / restricted / no-unlink (or similar) flag is set.
    public var hasProtectedFlags: Bool { (flags & PosixFS.protectedFlagsMask) != 0 }
}

/// Result of an fd-based directory listing ("." and ".." excluded).
public struct PosixDirectoryListing: Sendable, Equatable {
    public let names: [String]
    /// Entries whose name is not valid UTF-8 (they cannot be addressed safely → caller must skip).
    public let undecodableCount: Int
    public init(names: [String], undecodableCount: Int) {
        self.names = names; self.undecodableCount = undecodableCount
    }
}

public enum PosixFS {
    // Flag values from <sys/stat.h> (literal to avoid importer type ambiguities).
    public static let UF_IMMUTABLE_FLAG: UInt32 = 0x0000_0002
    public static let UF_APPEND_FLAG: UInt32 = 0x0000_0004
    public static let UF_DATAVAULT_FLAG: UInt32 = 0x0000_0080
    public static let SF_IMMUTABLE_FLAG: UInt32 = 0x0002_0000
    public static let SF_APPEND_FLAG: UInt32 = 0x0004_0000
    public static let SF_RESTRICTED_FLAG: UInt32 = 0x0008_0000
    public static let SF_NOUNLINK_FLAG: UInt32 = 0x0010_0000
    public static let SF_FIRMLINK_FLAG: UInt32 = 0x0080_0000
    public static let SF_DATALESS_FLAG: UInt32 = 0x4000_0000

    /// Any of these flags makes an entry untouchable (fail-safe superset of the required set).
    public static let protectedFlagsMask: UInt32 =
        UF_IMMUTABLE_FLAG | UF_APPEND_FLAG | UF_DATAVAULT_FLAG | SF_IMMUTABLE_FLAG | SF_APPEND_FLAG
        | SF_RESTRICTED_FLAG | SF_NOUNLINK_FLAG | SF_FIRMLINK_FLAG | SF_DATALESS_FLAG

    /// O_NOFOLLOW_ANY (macOS 11+): fail if ANY path component is a symlink. Used to open
    /// already-realpath'd absolute roots.
    static let O_NOFOLLOW_ANY_FLAG: Int32 = 0x2000_0000

    static func date(from ts: timespec) -> Date {
        Date(timeIntervalSince1970: Double(ts.tv_sec) + Double(ts.tv_nsec) / 1_000_000_000)
    }

    /// A single path component that can be passed to *at() calls.
    public static func isSafeName(_ name: String) -> Bool {
        if name.isEmpty || name == "." || name == ".." { return false }
        for b in name.utf8 where b == 0x2F || b == 0 { return false }
        return true
    }

    /// Decodes bytes as UTF-8 only if the round trip is lossless.
    static func exactUTF8String(_ bytes: [UInt8]) -> String? {
        if bytes.isEmpty || bytes.contains(0) { return nil }
        let s = String(decoding: bytes, as: UTF8.self)
        return Array(s.utf8) == bytes ? s : nil
    }

    /// Strips trailing slashes ("/a/b//" → "/a/b"); "/" stays "/".
    public static func stripTrailingSlashes(_ path: String) -> String {
        var p = path
        while p.count > 1 && p.hasSuffix("/") { p.removeLast() }
        return p
    }

    /// Byte-wise (not Unicode-equivalence) check that `path` is strictly below `root`.
    public static func isStrictlyInside(_ path: String, root: String) -> Bool {
        let r = Array(root.utf8)
        guard !r.isEmpty else { return false }
        let prefix: [UInt8] = r.last == 0x2F ? r : r + [0x2F]
        let p = Array(path.utf8)
        return p.count > prefix.count && p.starts(with: prefix)
    }

    /// Byte-wise equality.
    static func bytesEqual(_ a: String, _ b: String) -> Bool { Array(a.utf8) == Array(b.utf8) }

    // MARK: stat

    /// lstat(2): never follows a final symlink.
    public static func statNoFollow(path: String) -> Result<FileStat, PosixError> {
        var st = stat()
        if lstat(path, &st) != 0 { return .failure(.current()) }
        return .success(FileStat(raw: st))
    }

    /// fstat(2) on an open descriptor.
    public static func statFD(_ fd: Int32) -> Result<FileStat, PosixError> {
        var st = stat()
        if fstat(fd, &st) != 0 { return .failure(.current()) }
        return .success(FileStat(raw: st))
    }

    /// fstatat(dirFD, name, AT_SYMLINK_NOFOLLOW).
    public static func statAt(dirFD: Int32, name: String) -> Result<FileStat, PosixError> {
        guard isSafeName(name) else { return .failure(PosixError(code: EINVAL)) }
        var st = stat()
        if fstatat(dirFD, name, &st, AT_SYMLINK_NOFOLLOW) != 0 { return .failure(.current()) }
        return .success(FileStat(raw: st))
    }

    // MARK: open / close

    /// Opens an absolute, already-resolved directory path: O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC,
    /// plus O_NOFOLLOW_ANY when `rejectAnySymlink` (no component at all may be a symlink).
    public static func openDirectoryNoFollow(path: String, rejectAnySymlink: Bool = false) -> Result<Int32, PosixError> {
        let base: Int32 = O_RDONLY | O_DIRECTORY | O_CLOEXEC
        // O_NOFOLLOW_ANY already covers the final component; some kernels reject it combined with
        // O_NOFOLLOW (EINVAL). On EINVAL we fall back to O_NOFOLLOW plus an explicit check that the
        // path is already fully resolved (realpath == path ⇒ no symlink component).
        if rejectAnySymlink {
            let fd = open(path, base | O_NOFOLLOW_ANY_FLAG)
            if fd >= 0 { return .success(fd) }
            let err = PosixError.current()
            guard err.code == EINVAL else { return .failure(err) }
            guard let real = realPath(path), bytesEqual(stripTrailingSlashes(real), stripTrailingSlashes(path)) else {
                return .failure(PosixError(code: ELOOP))
            }
        }
        let fd = open(path, base | O_NOFOLLOW)
        if fd < 0 { return .failure(.current()) }
        return .success(fd)
    }

    /// openat(dirFD, name, O_RDONLY|O_DIRECTORY|O_NOFOLLOW|O_CLOEXEC).
    public static func openDirectoryNoFollow(at dirFD: Int32, name: String) -> Result<Int32, PosixError> {
        guard isSafeName(name) else { return .failure(PosixError(code: EINVAL)) }
        let fd = openat(dirFD, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
        if fd < 0 { return .failure(.current()) }
        return .success(fd)
    }

    public static func closeFD(_ fd: Int32) {
        if fd >= 0 { _ = close(fd) }
    }

    // MARK: listing

    /// Lists a directory from an open descriptor via fdopendir/readdir on a dup'd fd (the caller's
    /// fd stays open and usable). Returns a failure if readdir reports an error (fail-safe: the
    /// caller must then consider the directory content unknown).
    public static func listDirectory(fd: Int32) -> Result<PosixDirectoryListing, PosixError> {
        let dupFD = dup(fd)
        if dupFD < 0 { return .failure(.current()) }
        guard let dir = fdopendir(dupFD) else {
            let err = PosixError.current()
            _ = close(dupFD)
            return .failure(err)
        }
        defer { _ = closedir(dir) }   // also closes dupFD
        rewinddir(dir)
        var names: [String] = []
        var undecodable = 0
        while true {
            errno = 0
            guard let entry = readdir(dir) else {
                let e = errno
                if e != 0 { return .failure(PosixError(code: e)) }
                break
            }
            let length = Int(entry.pointee.d_namlen)
            let bytes: [UInt8] = withUnsafeBytes(of: entry.pointee.d_name) { raw in
                Array(raw.prefix(length))
            }
            if bytes == [0x2E] || bytes == [0x2E, 0x2E] { continue }
            if let name = exactUTF8String(bytes), isSafeName(name) {
                names.append(name)
            } else {
                undecodable += 1
            }
        }
        return .success(PosixDirectoryListing(names: names, undecodableCount: undecodable))
    }

    // MARK: removal (only ever called by SafeRemover after re-validation)

    /// unlinkat(dirFD, name, 0) — removes a directory entry; never follows symlinks.
    static func unlinkFile(at dirFD: Int32, name: String) -> Result<Void, PosixError> {
        guard isSafeName(name) else { return .failure(PosixError(code: EINVAL)) }
        if unlinkat(dirFD, name, 0) != 0 { return .failure(.current()) }
        return .success(())
    }

    /// unlinkat(dirFD, name, AT_REMOVEDIR) — only succeeds on an empty directory.
    static func removeEmptyDirectory(at dirFD: Int32, name: String) -> Result<Void, PosixError> {
        guard isSafeName(name) else { return .failure(PosixError(code: EINVAL)) }
        if unlinkat(dirFD, name, AT_REMOVEDIR) != 0 { return .failure(.current()) }
        return .success(())
    }

    // MARK: paths

    /// realpath(3) with a malloc'd buffer; nil on failure or non-UTF-8 result.
    public static func realPath(_ path: String) -> String? {
        guard let resolved = realpath(path, nil) else { return nil }
        defer { free(resolved) }
        let length = Int(strlen(resolved))
        let bytes: [UInt8] = resolved.withMemoryRebound(to: UInt8.self, capacity: length) { ptr in
            Array(UnsafeBufferPointer(start: ptr, count: length))
        }
        return exactUTF8String(bytes)
    }

    /// confstr(3) string value (e.g. `_CS_DARWIN_USER_TEMP_DIR`).
    public static func confstrString(_ name: Int32) -> String? {
        let needed = confstr(name, nil, 0)
        guard needed > 0 else { return nil }
        var buffer = [CChar](repeating: 0, count: needed + 1)
        let written = buffer.withUnsafeMutableBufferPointer { buf -> Int in
            confstr(name, buf.baseAddress, buf.count)
        }
        guard written > 0, written <= buffer.count else { return nil }
        let bytes: [UInt8] = buffer.prefix(while: { $0 != 0 }).map { UInt8(bitPattern: $0) }
        return exactUTF8String(bytes)
    }
}
