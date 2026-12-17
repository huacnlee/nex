# Rex NSH design system

Rex NSH reproduces the Rex app's design (source: `docs/design/rex-spec-part1.md` and `rex-spec-part2.md`, measured from Rex's screenshots at 1 pt = 1 px). Everything visible is built from `src/ui` and the theme tokens; feature code never styles controls itself or uses raw colours.

## Layers

| Layer | Where | What |
|---|---|---|
| Colour tokens | `theme.json` | Semantic roles in dark (Merino Dark chrome) and light (Merino Light) appearances. Classes name them: `bg-chrome`, `text-fg-muted`, `border-pane-border`, `bg-selection-row`… At run time "Tint with theme" re-derives the chrome roles from the terminal theme (`src/state/themes.ts` `chromeTokens`). |
| Other tokens | `src/ui/tokens.ts` | `radius`, `space`, `size`, `type`, `motion`, `shadow`; `duration()` scales motion by Settings ▸ Interface ▸ Animation; `color(token)` reads a colour token. |
| Components | `src/ui/*`, exported from `src/ui/index.ts` | Each wraps its `nsh/base` counterpart for focus, keyboard and accessibility. |
| Features | `src/workspace`, `src/overlays`, `src/settings`, … | Compose `ui` components only. A missing look becomes a `ui` variant first. |

## Colour roles (selection)

| Role | Dark | Use |
|---|---|---|
| `chrome` | `#0b0f13` | Window ground, toolbar, gutter |
| `pane` / `pane-border` | `#0f1217` / `#22252a` | Pane cards |
| `tab` / `tab-border` / `tab-icon` | `#2a2c30` / `#3b3d41` / `#3a3d41` | Active tab pill, shell tile |
| `toolbar-icon` / `toolbar-pressed` | `#a3a9af` / `#1c2125` | Toolbar glyphs, pressed state |
| `panel` / `panel-border` / `panel-border-outer` | `#1c1d20` / `#333436` / `#020203` | Popover chrome (palette, switcher, activity, find) |
| `panel-field` | `#333436` | Popover search field |
| `selection-row` / `shortcut` / `shortcut-selected` | `#0055bf` / `#727274` / `#b2ccec` | Selected list rows and their shortcuts |
| `card` / `separator` | `#12161a` / `#26292d` | Settings cards and row hairlines |
| `toggle-on` / `toggle-off` | `#0676fd` / `#292d30` | Switch tracks |
| `ring` / `link` | `#0073ff` / `#0a84ff` | Selection rings, focus, link buttons |
| `destructive` / `destructive-bg` | `#ff5658` / `#3a2023` | Stop Server…, Close… |
| `status-working/blocked/error/done` | `#0a86fe` / `#ffae0f` / `#ff7352` / `#92cb5c` | Activity |
| `find-match` | `#f4d722` | Current find match |

## Metrics

Toolbar 46 · tab pill 30 × 240 (capsule) · pane inset 8, radius 10, header 32 · popover radius 12, padding 6, field 30, rows 28 · palette 331 wide, 75 from the top · switcher anchored under the session pill · activity 301 wide, rows 44 · Settings: sidebar 214, rows 32; content 560; card radius 10, rows 39 (46 with a description) · toggles 36 × 20 · segmented 28 · buttons 22–30 capsules · shortcut chips 160 × 24.

Type: system UI font (Segoe UI Variable on Windows, SF Pro on macOS) at 13 body / 11 captions / 15 bold page titles; terminal text in the terminal font (Meslo LG S, shipped with the app, on macOS; Cascadia Mono on Windows until NSH's canvas draws bundled fonts there) at 14 (13 on macOS) with a 1.25 line.

## Components

| Component | Base | Variants |
|---|---|---|
| `Icon` | `Image` (tinted SVG) | 60+ glyphs in one stroke family (`icons.ts`) |
| `Button` | `nsh/base` Button | secondary, primary, destructive, tinted, link × sm, md, lg |
| `IconButton` | `nsh/base` Button | toolbar, pane, plain, capsule; pressed, dim, disabled |
| `Switch` | `nsh/base` Switch | — |
| `PopupSelect` | `nsh/base` Select | Rex's value + ⌃⌄ badge pop-up |
| `Segmented` | `ToggleGroup` / `Toggle` | text or icon + text |
| `Stepper` | `NumberInput` | with unit |
| `Slider` | `nsh/base` Slider | — |
| `TextField` | `Input` | normal, mono, large |
| `Tile` | View (radio) | accent ring when selected |
| `Section` / `Card` / `Row` / `DisclosureRow` / `Footnote` / `Value` / `AppIcon` | — | inset-grouped forms |
| `PanelFrame` / `PanelSearch` / `PanelRow` / `PanelHeader` / `PanelSeparator` / `Highlighted` / `EmptyRow` | — | popover chrome and lists with fuzzy-match highlighting |
| `Keycap` / `ShortcutChip` / `StatusDot` / `ProgressBar` / `ShellTile` / `Badge` | — | marks |
| `Dialog` | View over a scrim | confirmations; the safe action is the default |

Native context menus (tab, pane, terminal) use `Menu.popup` from `nsh/desktop`, as Rex uses the system's menus.

## Motion inventory

Durations come from `motion` and pass through `duration()` (Snappy ×1, Natural ×1.6 with springs, Off = 0). Terminal content never animates, only its cursor.

| Surface | Change | Tool | Tokens |
|---|---|---|---|
| Toolbar buttons, tab pills, session pill, rows, chips | hover / press fill | colour transition | `motion.hover`, `easeOut` |
| Tab pill close button | appears on hover / active | opacity transition | `motion.hover` |
| Activity marks (working) | pulse | keyframe `pulse` | 1400 ms loop |
| Switch | knob slides | transform transition | spring(700, 38) |
| Popovers (palette, switcher, activity, notices, dialogs) | appear | `createMotion` zoomIn on mount (`PanelFrame`) | `motion.popover` × animation style |
| Cursor | blink | 600 ms toggle (stops while typing, off when unfocused) | — |
| Cursor | glides to its next cell (jumps on another pane, a new font size, after being hidden, under reduced motion) | critically damped `Spring` on an animated translate, focused pane only | `motion.cursor` |
| Panes | split, close, zoom, divider drag | instant re-layout (Rex: terminals never animate) | — |

## Rules

1. Colours come from tokens; a theme's own colours are data (theme tiles, terminal).
2. Controls come from `src/ui`; never restyle a control in a feature.
3. Show only what works: a setting the app does not honor is not shown.
4. Keyboard first: every action has a command (`src/state/commands.ts`), a default shortcut where Rex has one (⌘ on macOS, Ctrl+Shift elsewhere so Ctrl+letters reach programs), and appears in the Command Palette.
5. Closing names what ends and defaults to Cancel (Escape and Enter): the program keeps running.
