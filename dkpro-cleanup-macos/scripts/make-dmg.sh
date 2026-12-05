#!/usr/bin/env bash
# Creates dist/DKProCleanup-<version>.dmg from dist/DKProCleanup.app.
# Usage: scripts/make-dmg.sh [version]   (default: $VERSION, then the app's Info.plist, then 1.0.0)
# Headless-safe: no AppleScript / Finder window styling (CI runners have no GUI session).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_DIR}"

APP_NAME="DKProCleanup"
VOLUME_NAME="DIAN K. PRO Cleanup"
DIST_DIR="${REPO_DIR}/dist"
APP_DIR="${DIST_DIR}/${APP_NAME}.app"

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[[ "$(uname -s)" == "Darwin" ]] || die "this script must run on macOS"
[[ -d "${APP_DIR}" ]] || die "${APP_DIR} not found; run scripts/build-app.sh first"

VERSION_ARG="${1:-${VERSION:-}}"
if [[ -z "${VERSION_ARG}" ]]; then
  VERSION_ARG="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "${APP_DIR}/Contents/Info.plist" 2>/dev/null || true)"
fi
VERSION_ARG="${VERSION_ARG:-1.0.0}"
[[ "${VERSION_ARG}" =~ ^[0-9A-Za-z.\-]+$ ]] || die "invalid version '${VERSION_ARG}'"

DMG_PATH="${DIST_DIR}/${APP_NAME}-${VERSION_ARG}.dmg"
STAGING="$(mktemp -d "${TMPDIR:-/tmp}/dkpro-dmg.XXXXXX")"
cleanup() { rm -rf "${STAGING}"; }
trap cleanup EXIT

log "staging in ${STAGING}"
ditto "${APP_DIR}" "${STAGING}/${APP_NAME}.app"
ln -s /Applications "${STAGING}/Applications"

rm -f "${DMG_PATH}"
log "creating ${DMG_PATH}"
hdiutil create \
  -volname "${VOLUME_NAME}" \
  -srcfolder "${STAGING}" \
  -fs HFS+ \
  -format UDZO \
  -imagekey zlib-level=9 \
  -ov \
  "${DMG_PATH}"

hdiutil verify "${DMG_PATH}"
log "sha256: $(shasum -a 256 "${DMG_PATH}" | awk '{print $1}')"
log "DMG ready: ${DMG_PATH}"
