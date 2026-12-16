// Rex's design tokens. Colours are semantic theme tokens (theme.json, read
// with `token()` or `bg-*` / `text-*` / `border-*` classes, tinted at run
// time by the terminal theme); everything else is here: radii, spacing,
// sizes, type and motion, all measured from Rex's own screens (1 pt = 1
// screenshot pixel). Features never use raw values: they use these and the
// `ui` components built on them.

import { token, type Tokens } from "nsh";
import { settings } from "../state/settings";
import { appearance } from "../state/appearance";

/** Every colour role the app draws with (theme.json). */
export type ColorToken = keyof Tokens;

/** A colour token's value now (reactive). */
export function color(name: ColorToken): string {
  return token(name) as string;
}

export const radius = {
  /** Text fields, keycaps, swatches. */
  field: 6,
  /** Popover and sidebar rows, search fields. */
  row: 8,
  /** Settings cards, tiles. */
  card: 10,
  /** Panes (Comfortable). */
  pane: 8,
  /** Popovers: palette, switcher, activity, find. */
  panel: 12,
  /** Sheets. */
  sheet: 16,
  /** Capsules: buttons, tabs, toggles, segmented controls. */
  full: 999,
} as const;

/** Rex's spacing scale. */
export const space = { 0: 0, 0.5: 2, 1: 4, 1.5: 6, 2: 8, 2.5: 10, 3: 12, 3.5: 14, 4: 16, 5: 20, 6: 24, 7: 28 } as const;

export const size = {
  toolbar: 46,
  tab: 30,
  tabWidth: 240,
  paneHeader: 32,
  paneInset: 8,
  panelRow: 28,
  panelField: 30,
  panelPadding: 6,
  paletteWidth: 331,
  paletteTop: 75,
  switcherWidth: 212,
  activityWidth: 301,
  activityRow: 44,
  formRow: 39,
  formRowTall: 46,
  sidebarRow: 32,
  sidebarWidth: 214,
  settingsContent: 560,
  toggle: { w: 36, h: 20, knob: 16 },
  segmented: 28,
  button: 24,
  buttonLarge: 30,
  textField: 24,
  shortcutChip: { w: 160, h: 24 },
  icon: { sm: 12, md: 14, lg: 16 },
} as const;

/** Type scale (system font; terminal text uses the terminal font). */
export const type = {
  caption: "text-[11px]",
  footnote: "text-[11px] text-fg-muted",
  body: "text-[13px]",
  bodyStrong: "text-[13px] font-semibold",
  label: "text-[12px]",
  title: "text-[15px] font-bold",
  sheetTitle: "text-[17px] font-bold",
  hero: "text-[26px] font-bold",
  mono: "font-mono text-[12px]",
} as const;

/** Motion: durations in ms and easings, scaled by Settings ▸ Interface ▸
 * Animation (Snappy, Natural, Off). Terminal content never animates. */
export const motion = {
  /** Hover washes, pressed fills. */
  hover: 120,
  /** Popovers appearing, rows sliding. */
  popover: 160,
  /** Sheets and dialogs. */
  sheet: 220,
  /** Toasts sliding in. */
  toast: 240,
  easeOut: "cubic-bezier(0.2, 0.8, 0.2, 1)",
  easeInOut: "cubic-bezier(0.4, 0, 0.2, 1)",
  spring: "spring(620, 36)",
} as const;

/** A duration as the person's animation style has it. */
export function duration(ms: number): number {
  const s = settings().animationStyle;
  if (s === "off") return 0;
  return s === "natural" ? Math.round(ms * 1.6) : ms;
}

/** Transition style for colour changes (hover, press, selection). */
export function colorTransition() {
  return { transitionProperty: "colors", transitionDuration: duration(motion.hover), transitionTimingFunction: motion.easeOut } as const;
}

/** Transition style for a popup's entrance (opacity and a small scale). */
export function popTransition() {
  return {
    transitionProperty: "opacity, transform",
    transitionDuration: duration(motion.popover),
    transitionTimingFunction: settings().animationStyle === "natural" ? motion.spring : motion.easeOut,
  } as const;
}

/** Shadows: soft, layered, never a dark halo. A tight contact shadow sets
 * the edge, a wide ambient one lifts the surface; under glass they are
 * lighter still, so the glass edge does the separating. */
/** Rex's selected row (the sidebar's lit tab, Settings' page): a pill of
 * glass over whatever is under it. A wash of light, lighter toward its foot;
 * a fine rim, brightest along the bottom edge where the glass catches the
 * light; a soft lift. White washes in the dark, so it suits a plain ground
 * and the window's material alike; in the light, a white pill on a hairline. */
export function selectedGlass() {
  return appearance() === "dark"
    ? {
        backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.13) 75%, rgba(255,255,255,0.16) 100%)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.09)",
        borderBottomColor: "rgba(255,255,255,0.24)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.22), 0 2px 8px rgba(0,0,0,0.12)",
      }
    : {
        backgroundImage: "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.78) 100%)",
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.07)",
        borderTopColor: "rgba(255,255,255,0.9)",
        boxShadow: "0 1px 2px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.05)",
      };
}

export const shadow = {
  panel: "0 0 1px rgba(0,0,0,0.28), 0 4px 10px rgba(0,0,0,0.14), 0 14px 36px rgba(0,0,0,0.22)",
  /** Dialogs: lifted a little higher than popovers. */
  dialog: "0 0 1px rgba(0,0,0,0.3), 0 6px 14px rgba(0,0,0,0.14), 0 22px 56px rgba(0,0,0,0.26)",
  toast: "0 0 1px rgba(0,0,0,0.24), 0 3px 8px rgba(0,0,0,0.12), 0 10px 28px rgba(0,0,0,0.18)",
  /** Under glass: soft, so the glass edge does the separating. */
  glass: "0 0 1px rgba(0,0,0,0.18), 0 4px 12px rgba(0,0,0,0.1), 0 16px 40px rgba(0,0,0,0.16)",
  knob: "0 1px 2px rgba(0,0,0,0.3), 0 0 1px rgba(0,0,0,0.2)",
} as const;
