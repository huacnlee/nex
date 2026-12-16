#!/bin/sh
# Install the published Nex app for the current user. No sudo required.
#   curl -fsSL https://huacnlee.github.io/nex/install.sh | sh
set -eu

version="${NEX_VERSION:-latest}"
destination="${NEX_INSTALL_DIR:-$HOME/Applications}"
uninstall=0
usage() {
  printf '%s\n' 'Usage: install.sh [--version VERSION] [--dir DIRECTORY] [--uninstall]' \
    'Defaults: the latest release, in ~/Applications.'
}
while [ "$#" -gt 0 ]; do
  case "$1" in
    --version|--dir)
      [ "$#" -ge 2 ] || { usage >&2; exit 2; }
      if [ "$1" = --version ]; then version="$2"; else destination="$2"; fi
      shift 2 ;;
    --uninstall) uninstall=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; exit 2 ;;
  esac
done
die() { printf 'Nex: %s\n' "$*" >&2; exit 1; }
repo=https://github.com/huacnlee/nex
case "$(uname -s):$(uname -m)" in
  Darwin:arm64|Darwin:aarch64) asset=nex-macos-aarch64.tar.gz ;;
  Darwin:*) die 'macOS releases are for Apple silicon only.' ;;
  Linux:*) die "There is no Linux package yet. Build it from source: $repo/blob/main/CONTRIBUTING.md" ;;
  *) die 'Use install.ps1 on Windows. This script installs Nex on macOS.' ;;
esac
app="$destination/Nex.app"

if [ "$uninstall" = 1 ]; then
  [ -d "$app" ] || die "Nex is not installed in $destination."
  # Sessions outlive the window in a server inside the app: never end them unasked.
  server="$app/Contents/MacOS/nexd"
  if [ -x "$server" ] && "$server" --status >/dev/null 2>&1; then
    die "Programs may still be running in Nex. End them with \"$server\" --stop, then run this again."
  fi
  rm -rf "$app"
  printf 'Removed %s. Settings were kept.\n' "$app"
  exit 0
fi

for tool in curl tar awk shasum ditto; do command -v "$tool" >/dev/null || die "Required command missing: $tool"; done
download() { curl --proto '=https' --tlsv1.2 --fail --silent --show-error --location "$@"; }
if [ "$version" = latest ]; then
  release_url="$(download --output /dev/null --write-out '%{url_effective}' "$repo/releases/latest")" \
    || die 'Could not reach GitHub to find the latest release.'
  version="${release_url##*/}"
  [ "$version" != releases ] || die "There is no release yet. Build it from source: $repo/blob/main/CONTRIBUTING.md"
fi
version="${version#v}"
awk -v version="$version" 'BEGIN {exit !(version ~ /^[0-9]+\.[0-9]+\.[0-9]+$/)}' \
  || die 'Version must be a release version such as 0.1.0 or v0.1.0.'
base="$repo/releases/download/v$version"
work="$(mktemp -d "${TMPDIR:-/tmp}/nex-install.XXXXXXXX")"
trap 'rm -rf "$work"' 0
printf 'Downloading Nex %s for macOS...\n' "$version"
download "$base/$asset" --output "$work/$asset" || die "Could not download $asset $version."
download "$base/SHA256SUMS" --output "$work/SHA256SUMS" || die "Could not download the checksums of $version."
expected="$(awk -v name="$asset" '$2 == name || $2 == "*" name { print $1 }' "$work/SHA256SUMS")"
[ "${#expected}" -eq 64 ] || die "Missing or invalid checksum for $asset"
case "$expected" in *[!a-fA-F0-9]*) die "Missing or invalid checksum for $asset" ;; esac
actual="$(shasum -a 256 "$work/$asset")"
[ "${actual%% *}" = "$expected" ] || die 'Checksum verification failed; nothing was installed.'

# Only files inside the app's one top-level directory.
tar -tzf "$work/$asset" > "$work/entries"
if ! awk '!($0 == "Nex.app" || index($0, "Nex.app/") == 1) || /(^|\/)\.\.(\/|$)/ {bad=1} END {exit bad}' "$work/entries"; then
  die 'Release archive contains an unsafe path.'
fi
mkdir "$work/unpacked"
tar -xzf "$work/$asset" -C "$work/unpacked"
for file in MacOS/Nex MacOS/nexd Info.plist; do
  [ -f "$work/unpacked/Nex.app/Contents/$file" ] || die "Release archive is missing $file."
done

mkdir -p "$destination"
staging="$(mktemp -d "$destination/.nex-install.XXXXXXXX")"
trap 'rm -rf "$work" "${staging:-}"' 0
ditto "$work/unpacked/Nex.app" "$staging/Nex.app"
# Replace the app as a unit; put the previous version back if that fails.
# A running server keeps the files it opened, so its programs carry on.
previous="$staging/previous"
if [ -e "$app" ]; then mv "$app" "$previous"; fi
if ! mv "$staging/Nex.app" "$app"; then
  if [ -e "$previous" ]; then mv "$previous" "$app"; fi
  die 'Could not replace the installed app; the previous version was kept.'
fi
printf 'Installed %s\nOpen it from Finder or Spotlight. Nex updates itself from then on.\n' "$app"
