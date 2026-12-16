# Starts Nex in demo mode, for recording: three sessions of scripted work
# (crates/nex-demo) on a server of its own, so your real sessions, paths and
# host name stay out of the picture. Quitting Nex ends the demo's programs.
#
#   powershell -File scripts/demo.ps1
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Push-Location "$root/crates/nex-demo"
cargo build --release --quiet
Pop-Location
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$home_ = Join-Path ([System.IO.Path]::GetTempPath()) ("nex-demo-" + [guid]::NewGuid().ToString("N").Substring(0, 8))
New-Item -ItemType Directory -Force $home_ | Out-Null
$env:NEX_DEMO = Join-Path $root "crates/nex-demo/target/release/nex-demo.exe"
$env:NEX_HOME = $home_
$env:NEX_NO_DAEMON = "1"
Push-Location $root
try { nsh run @args } finally {
  Pop-Location
  Remove-Item -Recurse -Force $home_ -ErrorAction SilentlyContinue
}
