// Settings ▸ Interface ▸ Interface style: Classic draws Rex's opaque
// chrome; Glass puts the window on the system's see-through material and
// floats the toolbar's controls and the popovers on glass:
//
// - macOS 26 and later: Liquid Glass (`glassEffect`) over a transparent
//   window.
// - Windows 11: Acrylic, the desktop behind blurred by the compositor, as
//   an accent: the window and its panes keep nearly all of their colour,
//   and what is behind only tints them.
// - Elsewhere: the same tints over an opaque window.
//
// Colours stay theme tokens: glass only lowers their opacity.

import { computed, platform } from "nsh";
import { settings } from "../state/settings";

/** Whether the interface is Glass. */
export const glassOn = computed(() => settings().interfaceStyle === "glass");

const mac = platform.os === "macos";
const windows = platform.os === "windows";

/** How much of each surface's own colour stays over the glass. */
export const glassAlpha = {
  /** The window ground around the panes: a wash of the theme over the
   * material. On Windows the same as the panes': Acrylic's own grey makes a
   * thinner wash read lighter than the panes, so the window and its panes
   * would look like two materials; at one opacity they are one sheet of
   * glass, the panes told apart by the theme's step and their hairline. */
  ground: mac ? 0.8 : 0.84,
  /** A colour wash painted over macOS's Liquid Glass ground: `NSGlassEffectView`
   * desaturates light tints (and drops its tint to neutral grey when inactive
   * or over dark desktops), so light themes keep more of their own chrome hue
   * while dark themes stay translucent enough to show what is behind. */
  groundWashDark: 0.35,
  groundWashLight: 0.78,
  /** A pane's terminal ground stays opaque (Rex keeps Liquid Glass on the
   * sidebar, toolbar, pane gaps and overlays, never washing out a terminal
   * theme's background behind the text). */
  pane: 1,
  /** The same in a light theme. */
  paneLight: 1,
  /** Popovers over glass. Off macOS there is no blur to lean on (see
   * `frosted`), so they keep nearly all of their colour. On macOS the wash
   * lies over the glass's own, which is near white in a light theme: more
   * than half and the panel reads as opaque, much less and what is behind
   * drowns the shortcuts' grey. */
  panel: mac ? 0.5 : 1,
  /** In-app notices: a few words over a terminal, so they can be clearer
   * than a popover's list. */
  toast: mac ? 0.28 : 1,
  /** Popovers in Classic. */
  panelClassic: mac ? 0.97 : 1,
  /** Dialogs, over terminals that recede behind them. */
  dialog: mac ? 0.5 : 0.92,
  dialogClassic: 0.92,
} as const;

/** Whether a `#rrggbb` colour is light (relative luminance >= 0.5). */
function isLight(c: string): boolean {
  const m = /^#([0-9a-f]{6})/i.exec(c.trim());
  if (!m) return false;
  const v = parseInt(m[1], 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b >= 128;
}

/** `#rrggbb` (or `#rrggbbaa`) at opacity `a`; other forms come back as they are. */
export function translucent(c: string, a: number): string {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(c.trim());
  if (!m) return c;
  const v = parseInt(m[1], 16);
  const base = m[2] ? parseInt(m[2], 16) / 255 : 1;
  return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${+(base * a).toFixed(3)})`;
}

/** The main window's attributes. Whether a window can show its material is
 * fixed when it opens (before the settings load), and the style can change
 * while it is open, so the window always has it: transparent on macOS, on
 * Acrylic on Windows. Classic paints an opaque ground over it. */
export function windowMaterial(): { transparent: boolean; backdrop: "none" | "popover" } {
  return { transparent: mac, backdrop: windows ? "popover" : "none" };
}

/** The style of the window's ground under Glass: Liquid Glass tinted with
 * the chrome on macOS, a wash of the chrome over Acrylic on Windows. A
 * window that is not `active` is opaque: the system drops most of the
 * glass's tint then, which leaves a murky grey no text reads well on. */
export function glassGround(chrome: string, active: boolean) {
  if (!active) return { backgroundColor: chrome };
  if (mac) {
    return {
      glassEffect: "regular" as const,
      glassTintColor: translucent(chrome, glassAlpha.ground),
      backgroundColor: translucent(chrome, isLight(chrome) ? glassAlpha.groundWashLight : glassAlpha.groundWashDark),
    };
  }
  return { backgroundColor: translucent(chrome, glassAlpha.ground) };
}

/** The style of a control floating on glass: the material, a blur to fall
 * back to, and no fill of its own (a fill hides the glass). */
export function glassControl(interactive = true) {
  return {
    glassEffect: (interactive ? "regular interactive" : "regular") as "regular interactive" | "regular",
    backdropFilter: "blur(24px) saturate(1.6)",
  };
}

/** A popover's, toast's or dialog's fill. On macOS: Liquid Glass under
 * Glass, a frosted blur in Classic, under a wash of the panel colour.
 * Elsewhere the panel colour alone, all but opaque: Windows' backdrop
 * blur does not reach the terminals' canvases and, on a partial redraw,
 * reads the view's own last frame, leaving a ghost of its text. */
export function frosted(panel: string, kind: "popover" | "dialog" | "toast" = "popover") {
  const glass = glassOn();
  const alpha = kind === "dialog" ? (glass ? glassAlpha.dialog : glassAlpha.dialogClassic) : glass ? glassAlpha[kind === "toast" ? "toast" : "panel"] : glassAlpha.panelClassic;
  if (!mac) return { backgroundColor: translucent(panel, alpha) };
  return {
    ...(glass ? { glassEffect: "regular" as const } : {}),
    backdropFilter: glass ? "blur(28px) saturate(1.7)" : "blur(24px) saturate(1.4)",
    backgroundColor: translucent(panel, alpha),
  };
}

/** A capsule on glass (the active tab): Liquid Glass on macOS; elsewhere,
 * where a blur of the window's own ground shows nothing, a wash of its
 * Classic fill so it still reads as raised. */
export function glassPill(fill: string) {
  return mac ? glassControl(false) : { backgroundColor: translucent(fill, 0.55) };
}

/** A window of the app's own beside the main one (Settings): on Windows it
 * always opens on Mica Alt, which Classic paints over, since a window's
 * material is fixed when it opens and the style can change while it is
 * open; on macOS it is transparent for the same reason. */
export function secondaryWindowMaterial(): { transparent: boolean; backdrop: "none" | "sidebar" } {
  return { transparent: mac, backdrop: windows ? "sidebar" : "none" };
}

/** The ground of a surface of a secondary window under Glass: the
 * material shows through a wash of `fill` (Liquid Glass on macOS); opaque
 * while the window is not `active`, as `glassGround`. */
export function glassSurface(fill: string, alpha: number, active: boolean) {
  if (!active) return { backgroundColor: fill };
  if (mac) {
    const wash = isLight(fill) ? Math.min(0.85, Math.max(alpha, 0.72)) : Math.min(0.6, alpha * 0.65);
    return { glassEffect: "regular" as const, glassTintColor: translucent(fill, alpha), backgroundColor: translucent(fill, wash) };
  }
  return { backgroundColor: translucent(fill, alpha) };
}
