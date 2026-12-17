// Theme files in and out: Rex's `themes.json` (SuperDesignTokens format:
// single theme object, `{ themes: [...] }`, or array of themes), Ghostty
// theme files (`palette = N=#rrggbb`, `background = …`), iTerm2's
// `.itermcolors` (an XML property list of colour dictionaries), and Nex's
// flat JSON form of a `TerminalTheme`.
// Pure functions: no signals, no storage, no files.

import { luminance, mix, parseRexTokens, type RexTokens, type TerminalTheme } from "./themes";

export class ThemeImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ThemeImportError";
  }
}

/** `#rrggbb` in lower case, from `#rgb`, `#rrggbb`, `#rrggbbaa` (alpha
 * dropped), with or without the `#`; `null` for anything else. */
export function normalizeHex(value: unknown): string | null {
  if (typeof value !== "string") return null;
  let s = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(s)) s = s.replace(/./g, (c) => c + c);
  else if (/^[0-9a-f]{8}$/i.test(s)) s = s.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(s)) return null;
  return `#${s.toLowerCase()}`;
}

/** The appearance a theme belongs to, by its background: light when black
 * text on it reads better than white (relative luminance over 0.179, where
 * the two contrasts are equal). */
export function appearanceFor(background: string): "light" | "dark" {
  return luminance(background) > 0.179 ? "light" : "dark";
}

const SEED_STANDARD = {
  light: ["#24292f", "#cf222e", "#116329", "#9d5c00", "#0969da", "#8250df", "#1b7c83", "#6e7781"],
  dark: ["#484f58", "#ff7b72", "#3fb950", "#d29922", "#58a6ff", "#bc8cff", "#39c5cf", "#b1bac4"],
};
const SEED_BRIGHT = {
  light: ["#57606a", "#a40e26", "#1a7f37", "#c47a00", "#218bff", "#a475f9", "#3192aa", "#8c959f"],
  dark: ["#6e7681", "#ffa198", "#56d364", "#e3b341", "#79c0ff", "#d2a8ff", "#56d4dd", "#ffffff"],
};

/** The colours a new theme starts from (Rex's theme editor, ⊕ New). */
export function seedTheme(appearance: "light" | "dark", id: string, name?: string): TerminalTheme {
  const light = appearance === "light";
  return {
    id,
    name: name ?? (light ? "Untitled Light Theme" : "Untitled Dark Theme"),
    appearance,
    background: light ? "#ffffff" : "#0d1117",
    foreground: light ? "#1f2328" : "#e6edf3",
    cursor: light ? "#0969da" : "#2f81f7",
    cursorText: light ? "#b6d8ff" : "#eff8ff",
    selection: light ? "#1f2328" : "#e6edf3",
    selectionText: light ? "#ffffff" : "#0d1117",
    ansi: [...SEED_STANDARD[appearance], ...SEED_BRIGHT[appearance]],
    builtIn: false,
  };
}

/** The colours a file gave; what it left out is filled in by `complete`. */
interface Partial16 {
  background?: string;
  foreground?: string;
  cursor?: string;
  cursorText?: string;
  selection?: string;
  selectionText?: string;
  ansi: (string | undefined)[];
}

/** A whole theme from what a file gave: the appearance by its background,
 * missing ANSI colours from the seed of that appearance (a missing bright
 * colour from its standard one, lifted a step), and the cursor and
 * selection from the text and background as terminals default them. */
function complete(p: Partial16, id: string, name: string, tokens?: RexTokens): TerminalTheme {
  const known = p.ansi.filter(Boolean).length;
  if (!p.background && !p.foreground && known === 0) throw new ThemeImportError("The file has no theme colors.");
  const appearance = p.background ? appearanceFor(p.background) : p.foreground ? (appearanceFor(p.foreground) === "dark" ? "light" : "dark") : "dark";
  const seed = seedTheme(appearance, id, name);
  const background = p.background ?? seed.background;
  const foreground = p.foreground ?? seed.foreground;
  const toward = appearance === "dark" ? "#ffffff" : "#000000";
  const ansi: string[] = [];
  for (let i = 0; i < 16; i++) {
    const given = p.ansi[i];
    if (given) ansi.push(given);
    else if (i >= 8 && p.ansi[i - 8]) ansi.push(mix(p.ansi[i - 8]!, toward, 0.18));
    else ansi.push(seed.ansi[i]);
  }
  return {
    id,
    name,
    appearance,
    background,
    foreground,
    cursor: p.cursor ?? foreground,
    cursorText: p.cursorText ?? background,
    selection: p.selection ?? foreground,
    selectionText: p.selectionText ?? background,
    ansi,
    builtIn: false,
    ...(tokens ? { tokens } : {}),
  };
}

/** A Ghostty theme file: `key = value` lines, `#` comments. */
export function parseGhostty(text: string, name: string, id = "imported"): TerminalTheme {
  const p: Partial16 = { ansi: [] };
  const keys: Record<string, keyof Omit<Partial16, "ansi">> = {
    background: "background",
    foreground: "foreground",
    "cursor-color": "cursor",
    "cursor-text": "cursorText",
    "selection-background": "selection",
    "selection-foreground": "selectionText",
  };
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim().toLowerCase();
    const value = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key === "palette") {
      const m = /^(\d+)\s*=\s*(\S+)$/.exec(value);
      if (!m) continue;
      const index = Number(m[1]);
      const color = normalizeHex(m[2]);
      if (index < 16 && color) p.ansi[index] = color;
    } else if (keys[key]) {
      const color = normalizeHex(value);
      if (color) p[keys[key]] = color;
    }
  }
  return complete(p, id, name);
}

function component(dict: string, channel: "Red" | "Green" | "Blue"): number | null {
  const m = new RegExp(`<key>\\s*${channel} Component\\s*</key>\\s*<(?:real|integer)>\\s*([^<\\s]+)\\s*</`).exec(dict);
  if (!m) return null;
  const v = Number(m[1]);
  return Number.isFinite(v) ? v : null;
}

/** An iTerm2 `.itermcolors` file: a property list whose keys ("Ansi 0
 * Color", "Background Color", …) hold dictionaries of Red, Green and Blue
 * Components from 0 to 1. */
export function parseItermColors(xml: string, name: string, id = "imported"): TerminalTheme {
  if (!/<plist[\s>]/.test(xml) || !/<dict>/.test(xml)) throw new ThemeImportError("The file is not an iTerm color preset.");
  const colors = new Map<string, string>();
  const re = /<key>\s*([^<]+?)\s*<\/key>\s*<dict>([\s\S]*?)<\/dict>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) {
    const [r, g, b] = [component(m[2], "Red"), component(m[2], "Green"), component(m[2], "Blue")];
    if (r == null || g == null || b == null) continue;
    const c = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255))).toString(16).padStart(2, "0");
    colors.set(m[1], `#${c(r)}${c(g)}${c(b)}`);
  }
  // iTerm 3.3's presets may hold a pair per colour, "(Light)" and "(Dark)":
  // the plain key, else the dark one.
  const get = (key: string) => colors.get(key) ?? colors.get(`${key} (Dark)`) ?? colors.get(`${key} (Light)`);
  const p: Partial16 = {
    background: get("Background Color"),
    foreground: get("Foreground Color"),
    cursor: get("Cursor Color"),
    cursorText: get("Cursor Text Color"),
    selection: get("Selection Color"),
    selectionText: get("Selected Text Color"),
    ansi: Array.from({ length: 16 }, (_, i) => get(`Ansi ${i} Color`)),
  };
  return complete(p, id, name);
}

/** A theme as JSON: either Nex's flat `TerminalTheme` JSON (`ansi` the 16
 * colours, or 8 with `ansiBright` the other 8; `selectedText` or
 * `selectionForeground` for `selectionText`), or Rex's `SuperDesignTokens`
 * JSON (`source` + `cssVariables` / `semantic`). Throws on JSON that is not
 * a theme. */
export function parseThemeJson(text: string, name?: string, id = "imported"): TerminalTheme {
  const themes = parseThemesJson(text, name, id);
  return themes[0];
}

/** One or more themes from JSON: a single theme object, a Rex `themes.json`
 * array, or `{ themes: [...] }`. */
export function parseThemesJson(text: string, name?: string, id = "imported"): TerminalTheme[] {
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    throw new ThemeImportError("The file is not valid JSON.");
  }
  const items: unknown[] = Array.isArray(data)
    ? data
    : Array.isArray(data?.themes)
      ? data.themes
      : [data];
  const themes: TerminalTheme[] = [];
  for (let i = 0; i < items.length; i++) {
    const fallback = items.length === 1 ? name : name ? `${name} ${i + 1}` : undefined;
    const t = themeFromObject(items[i], items.length === 1 ? id : `${id}-${i + 1}`, fallback);
    if (t) themes.push(t);
  }
  if (themes.length === 0) throw new ThemeImportError("The JSON is not a terminal theme.");
  return themes;
}

/** A theme from a parsed object (Nex flat JSON, Rex `SuperDesignTokens`
 * entry with `source` + `cssVariables`/`semantic`, or storage), or `null`
 * when it is not one. The appearance is the background's. */
export function themeFromObject(data: any, id: string, fallbackName?: string): TerminalTheme | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const src = data.source && typeof data.source === "object" && !Array.isArray(data.source) ? data.source : data;
  const ansiIn: unknown[] = Array.isArray(src.ansi) ? [...src.ansi] : [];
  if (Array.isArray(src.ansiBright)) ansiIn.splice(8, ansiIn.length - 8, ...src.ansiBright);
  const p: Partial16 = {
    background: normalizeHex(src.background) ?? undefined,
    foreground: normalizeHex(src.foreground ?? src.text) ?? undefined,
    cursor: normalizeHex(src.cursor) ?? undefined,
    cursorText: normalizeHex(src.cursorText) ?? undefined,
    selection: normalizeHex(src.selection ?? src.selectionBackground) ?? undefined,
    selectionText: normalizeHex(src.selectionText ?? src.selectedText ?? src.selectionForeground) ?? undefined,
    ansi: ansiIn.slice(0, 16).map((c) => normalizeHex(c) ?? undefined),
  };
  if (!p.background || !p.foreground) return null;
  const name = typeof data.name === "string" && data.name.trim() ? data.name.trim() : fallbackName ?? "Imported Theme";
  const tokens = parseRexTokens(
    (data.cssVariables ?? data.tokens) as Record<string, unknown> | undefined,
    data.semantic as Record<string, unknown> | undefined,
  );
  return complete(p, typeof data.id === "string" && data.id ? data.id : id, name, tokens);
}

/** A file's name without its folders and extension: the theme's name. */
export function themeNameFromFile(fileName: string): string {
  const base = fileName.replace(/^.*[\\/]/, "");
  const stem = base.replace(/\.(itermcolors|json|conf|theme|txt)$/i, "");
  return stem.trim() || "Imported Theme";
}

/** Any theme file, by its content (Rex/Nex JSON, a property list, else
 * Ghostty's lines) and name. Returns one or more themes (e.g., a Rex
 * `themes.json` catalog). */
export function parseThemesFromFile(fileName: string, text: string, id = "imported"): TerminalTheme[] {
  const name = themeNameFromFile(fileName);
  const body = text.replace(/^﻿/, "").trim();
  if (!body) throw new ThemeImportError("The file is empty.");
  if (body.startsWith("{") || body.startsWith("[")) return parseThemesJson(body, name, id);
  if (/\.itermcolors$/i.test(fileName) || body.startsWith("<?xml") || body.includes("<plist")) return [parseItermColors(body, name, id)];
  return [parseGhostty(body, name, id)];
}

/** Any theme file, returning its first theme. */
export function parseThemeFile(fileName: string, text: string, id = "imported"): TerminalTheme {
  return parseThemesFromFile(fileName, text, id)[0];
}

/** The JSON form `parseThemeJson` reads. Preserves Rex `--super-*` tokens
 * under `cssVariables` when present. */
export function themeToJson(t: TerminalTheme): string {
  return JSON.stringify(
    {
      name: t.name,
      background: t.background,
      foreground: t.foreground,
      cursor: t.cursor,
      cursorText: t.cursorText,
      selection: t.selection,
      selectionText: t.selectionText,
      ansi: t.ansi,
      ...(t.tokens ? { cssVariables: t.tokens } : {}),
    },
    null,
    2,
  );
}

/** `name`, or `name 2`, `name 3`, … when it is taken. */
export function uniqueName(name: string, taken: string[]): string {
  const set = new Set(taken.map((n) => n.toLowerCase()));
  if (!set.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) {
    const candidate = `${name} ${i}`;
    if (!set.has(candidate.toLowerCase())) return candidate;
  }
}
