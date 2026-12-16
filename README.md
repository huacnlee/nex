<p align="center"><img src="assets/icons/nex-icon-green-gray.svg" alt="Nex" width="128"></p>

<h1 align="center">Nex</h1>

<p align="center">
  <b>An open-source clone of Rex, the terminal.</b><br>
  English | <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center"><img src="docs/screenshots/main.png" alt="Nex with a tab split into two panes" width="800"></p>

Nex is an open-source clone of [Rex](https://www.superlogical.com/rex), the terminal from Superlogical. It brings Rex's
design and the way it works to a terminal anyone can read, build and change: sessions, tabs and splits that keep running
when the window closes, a keyboard-first command palette, and a calm, compact interface. It is built on
[NSH](https://nsh.dev), with Ghostty's terminal engine (libghostty-vt) inside.

- **Sessions, tabs and splits.** A session holds tabs; a tab holds panes split right, left, down, up or best fit. Drag
  to resize, balance, zoom a pane, swap panes, move a pane to another tab. Programs keep running when you close the
  window.
- **Ghostty's terminal.** True color, wide and combining characters, the alternate screen, bracketed paste, mouse
  reporting, the Kitty keyboard protocol, synchronized output, hyperlinks (OSC 8), prompt marks (OSC 133) and the
  working directory (OSC 7).
- **Fast.** Only the rows that changed are drawn again, once a frame however much output arrives. Box drawing and block
  elements are drawn as shapes, so lines join without gaps.
- **Command Palette.** Every action, found by its name or an abbreviation (`splr` → Split Pane Right), with its
  shortcut. Pages rename a tab or session, go to a directory, insert a path, change the theme and move a pane to a tab.
- **Session Switcher.** Filter, switch, or create a session by typing its name.
- **Find.** Search the screen and scrollback, every match highlighted.
- **Selection and links.** Word, line and block selection, copy on select, Ctrl-click (⌘-click) to open a link.
- **Activity.** Programs and coding agents report working, blocked, error and done (OSC 7501), progress (OSC 9;4) and
  notifications (OSC 9 / 777). They show on tabs and pane headers, in the Activity popover, and as notifications.
- **Themes.** Rex's Merino Light and Dark and a set of built-in themes, a theme editor, Ghostty and iTerm2 theme files
  imported, and the window tinted with the theme.
- **Shells on Windows.** PowerShell 7, Windows PowerShell, Nushell or Command Prompt as the default, and a tab with
  any of them from the ⌄ beside + or New Tab with Shell… in the palette. macOS and Linux start your login shell.
- **Safe closing.** Closing a pane, tab or session says what will end, and keeps it running unless you say otherwise.

## Install

macOS (Apple silicon):

```sh
curl -fsSL https://huacnlee.github.io/nex/install.sh | sh
```

Windows (x86_64), in PowerShell:

```powershell
irm https://huacnlee.github.io/nex/install.ps1 | iex
```

Both install the latest release for your user only, after checking its checksum; Nex updates itself from then on. To
remove it, download the script and run it with `--uninstall` (`-Uninstall` on Windows). There is no Linux package yet:
[build it from source](CONTRIBUTING.md#commands).

## Shortcuts

Rex's shortcuts on macOS. On Windows and Linux, ⌘ becomes Ctrl+Shift, so Ctrl with a letter always reaches your
programs. Every shortcut can be changed in Settings → Shortcuts.

| Action | macOS | Windows / Linux |
|---|---|---|
| Command Palette | ⇧⌘P | Ctrl+Shift+P |
| Change Session | ⌘K | Ctrl+Shift+K |
| New Tab | ⌘T | Ctrl+Shift+T |
| Split Right / Down | ⌘D / ⇧⌘D | Ctrl+Shift+D / Ctrl+Shift+E |
| Zoom Pane | ⇧⌘Enter | Ctrl+Shift+Z |
| Close Pane | ⌘W | Ctrl+Shift+W |
| Find | ⌘F | Ctrl+Shift+F |
| Copy / Paste | ⌘C / ⌘V | Ctrl+Shift+C / Ctrl+Shift+V |
| Settings | ⌘, | Ctrl+, |

### Keymaps: Default and Omarchy

Nex has two keymaps, chosen in Settings → Shortcuts → Keymap. **Default** is Rex's keys, above. **Omarchy** uses
[Omarchy](https://omarchy.org)'s Super keys, with panes for its windows and tabs for its workspaces, on top of the Default
keys, which keep working. Linux starts on Omarchy; macOS and Windows on Default (Windows keeps most Super keys for
itself).

| Action | Keys |
|---|---|
| Split the pane | Super+Enter |
| Close the pane | Super+W |
| Focus the pane left, right, up, down | Super+←/→/↑/↓ |
| Swap with the pane left, right, up, down | Super+Shift+←/→/↑/↓ |
| Zoom the pane | Super+F |
| Narrower / wider | Super+- / Super+= |
| Shorter / taller | Super+Shift+- / Super+Shift+= |
| Go to tab 1–9 | Super+1…9 |
| Move the pane to tab 1–9 | Super+Shift+1…9 |
| Next / previous tab | Super+Tab / Super+Shift+Tab |
| Command Palette | Super+Space |
| Shortcut settings | Super+K |

## Building

See [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

- [Native Shell](https://nsh.dev), the framework Nex is built with.
- [Rex](https://www.superlogical.com/rex) by Superlogical, whose design Nex follows.
- [Ghostty](https://ghostty.org)'s libghostty-vt, the terminal engine.
- [Lucide](https://lucide.dev), the icons.

Nex is an independent project, not affiliated with, endorsed by or supported by Superlogical or the authors of Rex.
