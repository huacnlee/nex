#!/usr/bin/env bash
# Puts Microsoft's current ConPTY (conpty.dll and OpenConsole.exe, from the
# Windows Terminal project, MIT licensed) next to Nex.exe or nexd.exe.
#
# Why: portable-pty loads a conpty.dll found beside the program before the
# one Windows ships. The system's ConPTY reorders a shell's output around
# the OSC 133 prompt marks it passes through: Nushell's prompt is then
# written past the line's end, and every key typed scrolls the screen up a
# line. The current ConPTY passes the shell's own sequences through, as
# Windows Terminal and WezTerm run it.
#
#   scripts/fetch-conpty.sh <directory of Nex.exe or nexd.exe> [x64|arm64]

set -euo pipefail

dest="${1:?usage: fetch-conpty.sh <dir> [x64|arm64]}"
arch="${2:-x64}"
version="1.25.261109001"
sha256="3d77f535df848e44225c2a8912ac844fecb23f3057732b639f3034b587496f09"
url="https://api.nuget.org/v3-flatcontainer/microsoft.windows.console.conpty/$version/microsoft.windows.console.conpty.$version.nupkg"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
curl -fsSL -o "$work/conpty.zip" "$url"
echo "$sha256  $work/conpty.zip" | sha256sum -c --quiet -
mkdir "$work/pkg"
if command -v unzip > /dev/null; then
  unzip -q "$work/conpty.zip" -d "$work/pkg"
else
  # Git Bash may have no unzip; Windows' own tar reads a zip.
  "$(cygpath -S)/tar.exe" -xf "$(cygpath -w "$work/conpty.zip")" -C "$(cygpath -w "$work/pkg")"
fi

mkdir -p "$dest"
cp "$work/pkg/runtimes/win-$arch/native/conpty.dll" "$dest/"
cp "$work/pkg/build/native/runtimes/$arch/OpenConsole.exe" "$dest/"
echo "ConPTY $version ($arch) -> $dest"
