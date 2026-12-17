#!/bin/sh
# Install the published Nex app for the current user, on macOS or Linux. No sudo required.
#   curl -fsSL https://huacnlee.github.io/nex/install.sh | sh
set -eu

version="${NEX_VERSION:-latest}"
destination="${NEX_INSTALL_DIR:-}"
uninstall=0
usage() {
  printf '%s\n' 'Usage: install.sh [--version VERSION] [--dir DIRECTORY] [--uninstall]' \
    'Defaults: the latest release, in ~/Applications on macOS and ~/.local/share on Linux.'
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
data="${XDG_DATA_HOME:-$HOME/.local/share}"
# `top` is the archive's one top-level directory, and what is installed.
case "$(uname -s):$(uname -m)" in
  Darwin:arm64|Darwin:aarch64)
    system=macOS asset=nex-macos-aarch64.tar.gz top=Nex.app
    files='Contents/MacOS/Nex Contents/MacOS/nexd Contents/Info.plist' server=Contents/MacOS/nexd
    destination="${destination:-$HOME/Applications}" ;;
  Darwin:*) die 'macOS releases are for Apple silicon only.' ;;
  Linux:x86_64|Linux:amd64)
    system=Linux asset=nex-linux-x86_64.tar.gz top=Nex
    files='Nex nexd com.huacnlee.nex.desktop com.huacnlee.nex.png' server=nexd
    destination="${destination:-$data}" ;;
  Linux:*) die 'Linux releases are for x86_64 only.' ;;
  *) die 'Use install.ps1 on Windows. This script installs Nex on macOS and Linux.' ;;
esac
app="$destination/$top"
command="$HOME/.local/bin/nex"
entry="$data/applications/com.huacnlee.nex.desktop"
icon="$data/icons/hicolor/512x512/apps/com.huacnlee.nex.png"
# Omarchy's menu: Setup > Defaults > Terminal lists Nex from this block.
omarchy_menu="${XDG_CONFIG_HOME:-$HOME/.config}/omarchy/extensions/omarchy-menu.jsonc"
omarchy_begin='  // >>> nex managed block, do not edit by hand'
omarchy_end='  // <<< nex managed block'

# Drops the block from the Omarchy menu file, leaving the rest as it was.
omarchy_menu_drop() {
  [ -f "$omarchy_menu" ] || return 0
  NEX_B="$omarchy_begin" NEX_E="$omarchy_end" awk '$0 == ENVIRON["NEX_B"] { skip = 1 } !skip { print } $0 == ENVIRON["NEX_E"] { skip = 0 }' \
    "$omarchy_menu" > "$omarchy_menu.nex" && mv "$omarchy_menu.nex" "$omarchy_menu"
}

# Adds Nex to Omarchy's Default Terminal choices. Picking it writes
# xdg-terminals.list, as Omarchy does for its own terminals.
omarchy_menu_add() {
  command -v omarchy-default-terminal >/dev/null || return 0
  mkdir -p "${omarchy_menu%/*}"
  [ -s "$omarchy_menu" ] || printf '{\n}\n' > "$omarchy_menu"
  omarchy_menu_drop
  # shellcheck disable=SC2016
  row='  "setup.default.terminal.nex": {"icon":"","label":"Nex","checked":"[[ \"$(omarchy-default-terminal)\" == com.huacnlee.nex.desktop ]]","action":"printf %s\\\\n \"# Terminal emulator preference order for xdg-terminal-exec\" com.huacnlee.nex.desktop > ~/.config/xdg-terminals.list && omarchy-notification-send -g  \"$(omarchy-i18n default.terminalSet Nex)\""},'
  # Before the file's last closing brace; the menu reads trailing commas.
  # ENVIRON, not -v: awk would read the row's backslashes as escapes.
  NEX_B="$omarchy_begin" NEX_R="$row" NEX_E="$omarchy_end" awk '
    { lines[NR] = $0 } /^[[:space:]]*}[[:space:]]*$/ { last = NR }
    END { for (i = 1; i <= NR; i++) { if (i == last) { print ENVIRON["NEX_B"]; print ENVIRON["NEX_R"]; print ENVIRON["NEX_E"] } print lines[i] } }' \
    "$omarchy_menu" > "$omarchy_menu.nex" && mv "$omarchy_menu.nex" "$omarchy_menu"
}

if [ "$uninstall" = 1 ]; then
  [ -d "$app" ] || die "Nex is not installed in $destination."
  [ -f "$app/$server" ] || die "$app does not hold Nex."
  # Sessions outlive the window in a server inside the app: never end them unasked.
  if [ -x "$app/$server" ] && "$app/$server" --status >/dev/null 2>&1; then
    die "Programs may still be running in Nex. End them with \"$app/$server\" --stop, then run this again."
  fi
  if [ "$system" = Linux ]; then
    if [ "$(readlink "$command" 2>/dev/null)" = "$app/Nex" ]; then rm -f "$command"; fi
    rm -f "$entry" "$icon"
    omarchy_menu_drop
  fi
  rm -rf "$app"
  printf 'Removed %s. Settings were kept.\n' "$app"
  exit 0
fi

for tool in curl tar awk; do command -v "$tool" >/dev/null || die "Required command missing: $tool"; done
download() { curl --proto '=https' --tlsv1.2 --fail --silent --show-error --location "$@"; }
digest() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi; }
if [ "$version" = latest ]; then
  release_url="$(download --output /dev/null --write-out '%{url_effective}' "$repo/releases/latest")" \
    || die 'Could not reach GitHub to find the latest release.'
  version="${release_url##*/}"
  [ "$version" != releases ] || die "Could not find a release. See $repo/releases."
fi
version="${version#v}"
awk -v version="$version" 'BEGIN {exit !(version ~ /^[0-9]+\.[0-9]+\.[0-9]+$/)}' \
  || die 'Version must be a release version such as 0.1.0 or v0.1.0.'
base="$repo/releases/download/v$version"
work="$(mktemp -d "${TMPDIR:-/tmp}/nex-install.XXXXXXXX")"
trap 'rm -rf "$work"' 0
printf 'Downloading Nex %s for %s...\n' "$version" "$system"
download "$base/$asset" --output "$work/$asset" || die "Could not download $asset $version."
download "$base/SHA256SUMS" --output "$work/SHA256SUMS" || die "Could not download the checksums of $version."
expected="$(awk -v name="$asset" '$2 == name || $2 == "*" name { print $1 }' "$work/SHA256SUMS")"
[ "${#expected}" -eq 64 ] || die "Missing or invalid checksum for $asset"
case "$expected" in *[!a-fA-F0-9]*) die "Missing or invalid checksum for $asset" ;; esac
actual="$(digest "$work/$asset")"
[ "${actual%% *}" = "$expected" ] || die 'Checksum verification failed; nothing was installed.'

# Only files inside the app's one top-level directory.
tar -tzf "$work/$asset" > "$work/entries"
if ! awk -v top="$top" '!($0 == top || index($0, top "/") == 1) || /(^|\/)\.\.(\/|$)/ {bad=1} END {exit bad}' "$work/entries"; then
  die 'Release archive contains an unsafe path.'
fi

if [ -e "$app" ] && [ ! -f "$app/$server" ]; then die "$app is not Nex; nothing was replaced."; fi
mkdir -p "$destination"
# Unpack beside the app, so putting it in place is a rename.
staging="$(mktemp -d "$destination/.nex-install.XXXXXXXX")"
trap 'rm -rf "$work" "${staging:-}"' 0
tar -xzf "$work/$asset" -C "$staging"
for file in $files; do
  [ -f "$staging/$top/$file" ] || die "Release archive is missing $file."
done
# Replace the app as a unit; put the previous version back if that fails.
# A running server keeps the files it opened, so its programs carry on.
previous="$staging/previous"
if [ -e "$app" ]; then mv "$app" "$previous"; fi
if ! mv "$staging/$top" "$app"; then
  if [ -e "$previous" ]; then mv "$previous" "$app"; fi
  die 'Could not replace the installed app; the previous version was kept.'
fi

if [ "$system" = macOS ]; then
  printf 'Installed %s\nOpen it from Finder or Spotlight. Nex updates itself from then on.\n' "$app"
  exit 0
fi
mkdir -p "${command%/*}" "${entry%/*}" "${icon%/*}"
if [ -e "$command" ] && [ ! -L "$command" ]; then
  printf 'Left %s alone: it is not a link to Nex.\n' "$command"
else
  ln -sfn "$app/Nex" "$command"
fi
cp "$app/com.huacnlee.nex.png" "$icon"
# Quoted, so a home directory with spaces works.
# shellcheck disable=SC2016
escaped="$(printf '%s' "$app/Nex" | sed 's/\\/\\\\/g; s/"/\\"/g; s/`/\\`/g; s/\$/\\$/g; s/[&|\\]/\\&/g')"
# A terminal emulator, with the arguments xdg-terminal-exec passes it, so
# the desktop (Omarchy's Super+Return, its TUIs) can open Nex as its terminal.
sed -e "s|^Exec=.*|Exec=\"$escaped\"|" -e 's|^Categories=.*|Categories=System;TerminalEmulator;|' \
  "$app/com.huacnlee.nex.desktop" > "$entry"
printf '%s\n' 'X-TerminalArgExec=-e' 'X-TerminalArgDir=--working-directory=' 'X-TerminalArgTitle=--title=' \
  'X-TerminalArgAppId=--app-id=' >> "$entry"
grep -q '^Categories=' "$entry" || printf '%s\n' 'Categories=System;TerminalEmulator;' >> "$entry"
omarchy_menu_add
printf 'Installed %s\nOpen it from your applications, or run nex. Nex updates itself from then on.\n' "$app"
# Missing libraries stop the app before it can say so itself.
if command -v ldd >/dev/null; then
  missing="$(ldd "$app/Nex" 2>/dev/null | awk '/not found/ { printf "%s ", $1 }')"
  [ -z "$missing" ] || printf 'Nex needs these libraries, which were not found: %s\n' "$missing"
fi
case ":${PATH:-}:" in *":${command%/*}:"*) ;; *) printf 'Add %s to your PATH to run nex by name.\n' "${command%/*}" ;; esac
