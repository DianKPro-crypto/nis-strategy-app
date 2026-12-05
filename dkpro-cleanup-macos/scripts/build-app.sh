#!/usr/bin/env bash
# Builds dist/DKProCleanup.app (universal when possible), signs it and produces the DMG.
#
# Environment:
#   VERSION           marketing version (CFBundleShortVersionString), default 1.0.0
#   BUILD             build number (CFBundleVersion), default: git commit count (or 1)
#   SIGNING_IDENTITY  "Developer ID Application: …" identity; unset → ad-hoc signature ("-")
#   SKIP_DMG=1        assemble and sign the app only
#
# No network, no secrets required. Runs on macOS with Xcode 16+ (Swift 6 toolchain).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_DIR}"

APP_NAME="DKProCleanup"
PRODUCT="DKProCleanup"
RESOURCE_BUNDLE="DKProCleanup_DKProCleanup.bundle"
DIST_DIR="${REPO_DIR}/dist"
APP_DIR="${DIST_DIR}/${APP_NAME}.app"
INFO_PLIST_SRC="${REPO_DIR}/Packaging/Info.plist"
ENTITLEMENTS="${REPO_DIR}/Packaging/DKProCleanup.entitlements"
ICON_SRC="${REPO_DIR}/Packaging/AppIcon.icns"
PLISTBUDDY="/usr/libexec/PlistBuddy"

VERSION="${VERSION:-1.0.0}"
if [[ -z "${BUILD:-}" ]]; then
  BUILD="$(git -C "${REPO_DIR}" rev-list --count HEAD 2>/dev/null || true)"
  [[ -n "${BUILD}" ]] || BUILD="1"
fi
export VERSION BUILD

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[[ "$(uname -s)" == "Darwin" ]] || die "this script must run on macOS"
[[ -f "${INFO_PLIST_SRC}" ]] || die "missing ${INFO_PLIST_SRC}"
[[ -f "${ENTITLEMENTS}" ]] || die "missing ${ENTITLEMENTS}"
[[ -f "${ICON_SRC}" ]] || die "missing ${ICON_SRC}"
[[ "${VERSION}" =~ ^[0-9]+(\.[0-9]+){0,2}$ ]] || die "VERSION must look like 1.2.3 (got '${VERSION}')"
[[ "${BUILD}" =~ ^[0-9]+(\.[0-9]+){0,2}$ ]] || die "BUILD must be numeric (got '${BUILD}')"

# ---------------------------------------------------------------------------
# 1. Compile (universal arm64 + x86_64, native fallback)
# ---------------------------------------------------------------------------
ARCH_ARGS=(--arch arm64 --arch x86_64)
log "swift build -c release ${ARCH_ARGS[*]}"
if swift build -c release "${ARCH_ARGS[@]}" --product "${PRODUCT}"; then
  BIN_PATH="$(swift build -c release "${ARCH_ARGS[@]}" --show-bin-path)"
  BUILD_KIND="universal"
else
  log "universal build failed; falling back to the native architecture ($(uname -m))"
  swift build -c release --product "${PRODUCT}"
  BIN_PATH="$(swift build -c release --show-bin-path)"
  BUILD_KIND="native-$(uname -m)"
fi

BINARY="${BIN_PATH}/${PRODUCT}"
[[ -x "${BINARY}" ]] || die "binary not found at ${BINARY}"
log "binary: ${BINARY} (${BUILD_KIND})"
lipo -info "${BINARY}" || true

# ---------------------------------------------------------------------------
# 2. Assemble the .app bundle
# ---------------------------------------------------------------------------
log "assembling ${APP_DIR}"
rm -rf "${APP_DIR}"
mkdir -p "${APP_DIR}/Contents/MacOS" "${APP_DIR}/Contents/Resources"

cp "${BINARY}" "${APP_DIR}/Contents/MacOS/${APP_NAME}"
chmod 755 "${APP_DIR}/Contents/MacOS/${APP_NAME}"

cp "${INFO_PLIST_SRC}" "${APP_DIR}/Contents/Info.plist"
"${PLISTBUDDY}" -c "Set :CFBundleShortVersionString ${VERSION}" "${APP_DIR}/Contents/Info.plist"
"${PLISTBUDDY}" -c "Set :CFBundleVersion ${BUILD}" "${APP_DIR}/Contents/Info.plist"
plutil -lint "${APP_DIR}/Contents/Info.plist"
printf 'APPL????' > "${APP_DIR}/Contents/PkgInfo"

cp "${ICON_SRC}" "${APP_DIR}/Contents/Resources/AppIcon.icns"

if [[ -d "${BIN_PATH}/${RESOURCE_BUNDLE}" ]]; then
  # ditto preserves the bundle structure; no symlinks are expected inside it.
  ditto "${BIN_PATH}/${RESOURCE_BUNDLE}" "${APP_DIR}/Contents/Resources/${RESOURCE_BUNDLE}"
  log "copied resource bundle ${RESOURCE_BUNDLE}"
else
  die "SwiftPM resource bundle ${RESOURCE_BUNDLE} not found in ${BIN_PATH}"
fi

# Strip extended attributes (Finder info, quarantine) that would break the signature.
xattr -cr "${APP_DIR}"

# ---------------------------------------------------------------------------
# 3. Code signing (hardened runtime in both modes)
# ---------------------------------------------------------------------------
if [[ -n "${SIGNING_IDENTITY:-}" ]]; then
  log "signing with identity: ${SIGNING_IDENTITY}"
  codesign --force --sign "${SIGNING_IDENTITY}" \
    --options runtime --timestamp \
    --entitlements "${ENTITLEMENTS}" \
    "${APP_DIR}"
else
  log "SIGNING_IDENTITY not set: ad-hoc signature (not notarizable; see docs/PACKAGING.md)"
  codesign --force --sign - \
    --options runtime \
    --entitlements "${ENTITLEMENTS}" \
    "${APP_DIR}"
fi

log "verifying signature"
codesign --verify --deep --strict --verbose=2 "${APP_DIR}"
codesign --display --verbose=2 "${APP_DIR}" 2>&1 | sed 's/^/    /' || true

# ---------------------------------------------------------------------------
# 4. DMG
# ---------------------------------------------------------------------------
if [[ "${SKIP_DMG:-0}" == "1" ]]; then
  log "SKIP_DMG=1: done (${APP_DIR})"
  exit 0
fi
"${SCRIPT_DIR}/make-dmg.sh" "${VERSION}"
log "done"
