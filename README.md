<p align="center"><img src="assets/icons/nex-icon-green-gray.svg" alt="Nex" width="128"></p>

<h1 align="center">Nex</h1>

<p align="center">
  <b>A cross-platform terminal for macOS, Windows and Linux.</b><br>
  <a href="https://huacnlee.github.io/nex/">Website</a> · English · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center"><img src="website/public/screenshot.webp" alt="Nex: sessions in the sidebar, and a tab split into three panes" width="900"></p>
<p align="center">
  <img src="website/public/screenshot-toolbar.webp" alt="The tabs along the top of the window" width="446">
  <img src="website/public/screenshot-classic.webp" alt="The Classic style, without a toolbar" width="446">
</p>

Nex is an open-source clone of [Rex](https://www.superlogical.com/rex), built to try out what [NSH](https://nsh.dev) can
do.

## Install

macOS (Apple silicon) and Linux (x86_64):

```sh
curl -fsSL https://huacnlee.github.io/nex/install.sh | sh
```

Windows (x86_64), in PowerShell:

```powershell
irm https://huacnlee.github.io/nex/install.ps1 | iex
```

Nex then updates itself.

## Features

- **Your programs keep running** when you close the window. Open Nex again and they are where you left them.
- **Sessions, tabs and splits** to keep each project together.
- **Command Palette** for every action: type a few letters of its name.
- **Agent activity**: see which coding agents are working, waiting for you or done.
- **Themes**: built-in ones, a theme editor, and your Ghostty or iTerm2 themes.
- **Ghostty's terminal engine** inside.

## Shortcuts

| Action | macOS | Windows / Linux |
|---|---|---|
| Command Palette | ⇧⌘P | Ctrl+Shift+P |
| New tab | ⌘T | Ctrl+Shift+T |
| Split right / down | ⌘D / ⇧⌘D | Ctrl+Shift+D / Ctrl+Shift+E |
| Zoom pane | ⇧⌘Enter | Ctrl+Shift+Z |
| Change session | ⌘K | Ctrl+Shift+K |
| Find | ⌘F | Ctrl+Shift+F |

See and change all of them in Settings → Shortcuts, where you can also choose the [Omarchy](https://omarchy.org) keymap
(the default on Linux).

## Uninstall

macOS and Linux:

```sh
curl -fsSL https://huacnlee.github.io/nex/install.sh | sh -s -- --uninstall
```

Windows:

```powershell
& ([scriptblock]::Create((irm https://huacnlee.github.io/nex/install.ps1))) -Uninstall
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

[Native Shell](https://nsh.dev), [Ghostty](https://ghostty.org)'s libghostty-vt, [Lucide](https://lucide.dev) icons, and
the design of [Rex](https://www.superlogical.com/rex).

Nex is an independent project, not affiliated with, endorsed by or supported by Superlogical or the authors of Rex.
