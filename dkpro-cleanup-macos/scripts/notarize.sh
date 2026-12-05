#!/usr/bin/env bash
# Notarizes and staples the DMG. REQUIRES a paid Apple Developer Program membership.
#
# One-time setup (on the Mac that holds the Developer ID certificate):
#   xcrun notarytool store-credentials "dkpro-notary" \
#       --apple-id "<apple-id-email>" --team-id "<TEAMID>" --password "<app-specific-password>"
# Then:
#   export SIGNING_IDENTITY="Developer ID Application: <Name> (<TEAMID>)"
#   export NOTARY_PROFILE="dkpro-notary"
#   ./scripts/build-app.sh            # signs app with Developer ID + hardened runtime + timestamp
#   ./scripts/notarize.sh [path/to.dmg]
#
# Credentials stay in the login keychain (notarytool keychain profile); nothing is stored in the repo.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_DIR}"

APP_DIR="${REPO_DIR}/dist/DKProCleanup.app"

log() { printf '==> %s\n' "$*"; }
die() { printf 'error: %s\n' "$*" >&2; exit 1; }

[[ "$(uname -s)" == "Darwin" ]] || die "this script must run on macOS"

if ! security find-identity -v -p codesigning 2>/dev/null | grep -q "Developer ID Application"; then
  cat >&2 <<'MSG'
error: no "Developer ID Application" signing identity found in the keychain.

Notarization requires a paid Apple Developer Program membership (99 USD / year).
Until then, distribute the ad-hoc signed DMG produced by scripts/build-app.sh and open it once via
System Settings > Privacy & Security > "Open Anyway" (see README.md and docs/PACKAGING.md).
MSG
  exit 2
fi

[[ -n "${SIGNING_IDENTITY:-}" ]] || die "SIGNING_IDENTITY is not set (e.g. \"Developer ID Application: Name (TEAMID)\")"
[[ -n "${NOTARY_PROFILE:-}" ]] || die "NOTARY_PROFILE is not set (create it with 'xcrun notarytool store-credentials')"

DMG_PATH="${1:-}"
if [[ -z "${DMG_PATH}" ]]; then
  DMG_PATH="$(ls -t "${REPO_DIR}"/dist/DKProCleanup-*.dmg 2>/dev/null | head -n 1 || true)"
fi
[[ -n "${DMG_PATH}" && -f "${DMG_PATH}" ]] || die "no DMG found; run scripts/build-app.sh first or pass a path"

# The app inside must already carry a Developer ID signature (not ad-hoc).
if [[ -d "${APP_DIR}" ]]; then
  if codesign --display --verbose=2 "${APP_DIR}" 2>&1 | grep -q "Signature=adhoc"; then
    die "${APP_DIR} is ad-hoc signed; rebuild with SIGNING_IDENTITY set"
  fi
fi

log "signing the DMG container"
codesign --force --sign "${SIGNING_IDENTITY}" --timestamp "${DMG_PATH}"

log "submitting ${DMG_PATH} to the Apple notary service (this can take several minutes)"
xcrun notarytool submit "${DMG_PATH}" --keychain-profile "${NOTARY_PROFILE}" --wait

log "stapling the ticket"
xcrun stapler staple "${DMG_PATH}"
xcrun stapler validate "${DMG_PATH}"

log "Gatekeeper assessment"
spctl --assess --type open --context context:primary-signature --verbose=2 "${DMG_PATH}" || true

log "notarized: ${DMG_PATH}"
