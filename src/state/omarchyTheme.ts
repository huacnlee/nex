// The Omarchy system theme as a terminal theme ("Omarchy" in Settings ▸
// Themes, on Omarchy only). nex-native reads Omarchy's current colors.toml
// and tells us each time `omarchy theme set` changes it, so a terminal on
// it follows the desktop's theme as it changes.

import { Nex } from "nex-native";
import { omarchyTheme } from "./appearance";
import { mix, type TerminalTheme } from "./themes";

export const OMARCHY_THEME_ID = "omarchy";

/** nex-native's reading of the theme as the app's theme; null for none or
 * one that isn't whole. A palette without a selection colour gets one
 * mixed from its background and cursor, as the built-ins do. */
export function omarchyThemeFrom(raw: any): TerminalTheme | null {
  if (!raw || typeof raw !== "object") return null;
  const { background, foreground, cursor, ansi } = raw;
  if (typeof background !== "string" || typeof foreground !== "string" || !Array.isArray(ansi) || ansi.length !== 16) return null;
  const appearance: "light" | "dark" = raw.appearance === "light" ? "light" : "dark";
  const caret = typeof cursor === "string" ? cursor : foreground;
  return {
    id: OMARCHY_THEME_ID,
    name: typeof raw.name === "string" && raw.name ? raw.name : "Omarchy",
    appearance,
    background,
    foreground,
    cursor: caret,
    cursorText: typeof raw.cursorText === "string" ? raw.cursorText : background,
    selection: typeof raw.selection === "string" ? raw.selection : mix(background, caret, appearance === "dark" ? 0.35 : 0.22),
    selectionText: typeof raw.selectionText === "string" ? raw.selectionText : foreground,
    ansi: [...ansi],
    builtIn: true,
  };
}

let started = false;

/** Follows the Omarchy theme (call once, in the app root). */
export function followOmarchyTheme() {
  if (started) return;
  started = true;
  Nex.watchOmarchyTheme((raw: unknown) => omarchyTheme.set(omarchyThemeFrom(raw)));
}
