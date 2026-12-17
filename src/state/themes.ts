// Terminal themes: Rex's built-ins (Merino Light and Dark, the defaults,
// and the named themes of the theme picker) plus the user's own. A theme
// colours the terminal and, with "Tint with theme", the window's chrome.

export interface TerminalTheme {
  id: string;
  name: string;
  appearance: "light" | "dark";
  background: string;
  foreground: string;
  cursor: string;
  cursorText: string;
  selection: string;
  selectionText: string;
  /** 16 colours: 0–7 standard, 8–15 bright. */
  ansi: string[];
  builtIn: boolean;
}

function rgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

function hex([r, g, b]: [number, number, number]): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0");
  return `#${c(r)}${c(g)}${c(b)}`;
}

/** `a` moved toward `b` by `t` (0–1). */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgb(a), rgb(b)];
  return hex([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
}

/** A terminal ground darkened behind an overlay (Find). */
export function shaded(background: string): string {
  return mix(background, "#000000", 0.45);
}

export function luminance(c: string): number {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function theme(
  id: string,
  name: string,
  appearance: "light" | "dark",
  bg: string,
  fg: string,
  cursor: string,
  standard: string[],
  bright?: string[],
  extra?: Partial<TerminalTheme>,
): TerminalTheme {
  const toward = appearance === "dark" ? "#ffffff" : "#000000";
  const b = bright ?? standard.map((c, i) => (i === 0 ? mix(c, fg, 0.35) : mix(c, toward, 0.18)));
  return {
    id,
    name,
    appearance,
    background: bg,
    foreground: fg,
    cursor,
    cursorText: extra?.cursorText ?? bg,
    selection: extra?.selection ?? mix(bg, cursor, appearance === "dark" ? 0.35 : 0.22),
    selectionText: extra?.selectionText ?? fg,
    ansi: [...standard, ...b],
    builtIn: true,
  };
}

export const builtInThemes: TerminalTheme[] = [
  // Light
  theme("merino-light", "Merino Light", "light", "#ffffff", "#1c2024", "#0050f4",
    ["#20242a", "#d60022", "#005f0e", "#9b4d00", "#0050f4", "#7337e1", "#00757d", "#626b75"],
    ["#5b636e", "#ff2b4a", "#00851a", "#c26a00", "#2c73ff", "#9563ff", "#009aa3", "#8a939d"],
    { selection: "#b6d3ff", selectionText: "#1c2024" }),
  theme("alpine-milk", "Alpine Milk", "light", "#f8fafc", "#26313d", "#2f6fdb",
    ["#2b3440", "#c8323e", "#2f7d3c", "#a46a00", "#2f6fdb", "#8a4fcf", "#1d8090", "#6b7683"],
    undefined, { selection: "#cee2f7" }),
  theme("buttercream-diner", "Buttercream Diner", "light", "#faf5e7", "#3b2a1a", "#d9502e",
    ["#3b2a1a", "#c43b2a", "#4f7a1f", "#a56300", "#2c6bb0", "#a3488f", "#2b8a8a", "#7a6a55"],
    undefined, { selection: "#f5d98f" }),
  theme("coastal-linen", "Coastal Linen", "light", "#faf3e8", "#2a3a40", "#00839a",
    ["#2a3a40", "#c0443b", "#3d7f4a", "#9c6b1a", "#1f6c99", "#8e4f9e", "#00839a", "#6f7c80"],
    undefined, { selection: "#bfe0e6" }),
  theme("glacier-mist", "Glacier Mist", "light", "#f1f6f9", "#22303a", "#3c8dbc",
    ["#22303a", "#c23a4b", "#2e7d5b", "#a36a14", "#2c6fb5", "#7c55c7", "#26889a", "#687784"]),
  theme("paper-lantern", "Paper Lantern", "light", "#fbf8f1", "#2e2a24", "#c2410c",
    ["#2e2a24", "#b42318", "#3f7d20", "#a15c07", "#2563a8", "#8e3ea6", "#0e7c86", "#716a5f"]),
  theme("sage-orchard", "Sage Orchard", "light", "#f4f7f0", "#27322a", "#4d7c0f",
    ["#27322a", "#b5372c", "#4d7c0f", "#9a6700", "#2b6cb0", "#86449c", "#1f7f6e", "#6a7468"]),
  theme("porcelain-sky", "Porcelain Sky", "light", "#f7f9ff", "#1e2540", "#4f46e5",
    ["#1e2540", "#d0314c", "#14803c", "#a16207", "#4f46e5", "#9333ea", "#0e7490", "#64748b"]),
  // Dark
  theme("merino-dark", "Merino Dark", "dark", "#0f1217", "#e1eaf1", "#006fff",
    ["#3f454f", "#ff5657", "#00be19", "#d68c00", "#3499ff", "#b276ff", "#00c6d3", "#a7b1bc"],
    ["#6b7380", "#ff7b7c", "#3ddc4f", "#f2a92a", "#62b2ff", "#c89bff", "#3cdde8", "#e1eaf1"],
    { cursorText: "#0f1217", selection: "#264a78", selectionText: "#e1eaf1" }),
  theme("abyssal-trench", "Abyssal Trench", "dark", "#0c1a26", "#a6c1d0", "#00eab6",
    ["#18222c", "#ff6b7a", "#33d6a6", "#e0b45c", "#4ab3ff", "#a98bff", "#00eab6", "#7290a1"]),
  theme("basalt-shore", "Basalt Shore", "dark", "#1a1d1f", "#d6dcd9", "#5fd3b5",
    ["#2b302f", "#ef6f6c", "#5fd3b5", "#e2c072", "#6fa8dc", "#c792ea", "#56c2d6", "#a4aeab"]),
  theme("cathode-amber", "Cathode Amber", "dark", "#1a140d", "#f0a04b", "#ffa500",
    ["#4a3418", "#ff6b3d", "#c7b23c", "#ffa500", "#d08b47", "#e07a5f", "#e8b964", "#f0a04b"]),
  theme("charcoal-atelier", "Charcoal Atelier", "dark", "#161616", "#e4e1dc", "#f2b134",
    ["#2c2c2c", "#e5534b", "#8fbf6d", "#f2b134", "#6c9bd2", "#c48cd8", "#5fb8b0", "#b8b3ab"]),
  theme("cinder-peak", "Cinder Peak", "dark", "#1b1414", "#ecd9d3", "#ff7043",
    ["#3a2a28", "#ff5a4f", "#9ccc65", "#ffb74d", "#64a6e8", "#d48fd0", "#4fc3c7", "#bfa9a2"]),
  theme("cobalt-foundry", "Cobalt Foundry", "dark", "#0d1630", "#dbe4ff", "#ffc800",
    ["#24305a", "#ff5c7a", "#3ad29f", "#ffc800", "#4d8dff", "#b48cff", "#38d0ef", "#a9b6dd"]),
  theme("ember-hollow", "Ember Hollow", "dark", "#1c1210", "#f3dfd2", "#ff8a3d",
    ["#3b2620", "#ff5e3a", "#a8c66c", "#ff8a3d", "#6aa3d9", "#d38fc6", "#59c3b7", "#c9b0a2"]),
  theme("heliotrope-haze", "Heliotrope Haze", "dark", "#1a1424", "#e8dcf7", "#c792ea",
    ["#2f2640", "#ff6e9c", "#8fdc9b", "#f6c177", "#82aaff", "#c792ea", "#7fdbe0", "#b7a8cc"]),
  theme("ink-meridian", "Ink Meridian", "dark", "#0e1116", "#cdd6e4", "#7aa2f7",
    ["#232833", "#f7768e", "#9ece6a", "#e0af68", "#7aa2f7", "#bb9af7", "#7dcfff", "#a9b1d6"]),
  theme("juniper-smoke", "Juniper Smoke", "dark", "#141a18", "#d4ddd8", "#86c5a4",
    ["#27302c", "#e57373", "#86c5a4", "#d9b46a", "#78a9d6", "#b89ad6", "#6cc0c0", "#a3b0aa"]),
  theme("midnight-tundra", "Midnight Tundra", "dark", "#0b1220", "#d8e2f0", "#88c0d0",
    ["#1f2a3d", "#e06c75", "#a3d39c", "#ebcb8b", "#81a1c1", "#b48ead", "#88c0d0", "#aab6c8"]),
  theme("misty-forest", "Misty Forest", "dark", "#121a16", "#d5e3da", "#7ccf8a",
    ["#25332b", "#e8766d", "#7ccf8a", "#d6c26a", "#6fa3c9", "#b78ec8", "#6cc6b8", "#a5b5ab"]),
  theme("moss-cathedral", "Moss Cathedral", "dark", "#161a10", "#dfe3cf", "#b5c95a",
    ["#2c3322", "#e06b5d", "#b5c95a", "#e0b85a", "#7d9fc4", "#b38fc0", "#78b8a4", "#adb39a"]),
  theme("neon-arcade", "Neon Arcade", "dark", "#0a0714", "#f2e9ff", "#ff2bd6",
    ["#251c3b", "#ff3b6b", "#2bff88", "#ffe14d", "#3b9bff", "#ff2bd6", "#2be8ff", "#c7b8e6"]),
  theme("nocturne-rose", "Nocturne Rose", "dark", "#1a1216", "#f1dde4", "#f28fad",
    ["#33242b", "#f2637e", "#a6d189", "#e5c890", "#8caaee", "#f28fad", "#81c8be", "#c6aab4"]),
  theme("obsidian-tide", "Obsidian Tide", "dark", "#0a0f12", "#d1e0e6", "#4fd1c5",
    ["#1c262b", "#f56565", "#68d391", "#f6c05c", "#63b3ed", "#b794f4", "#4fd1c5", "#a0b4bc"]),
  theme("slate-harbor", "Slate Harbor", "dark", "#161b22", "#e6edf3", "#2f81f7",
    ["#484f58", "#ff7b72", "#3fb950", "#d29922", "#58a6ff", "#bc8cff", "#39c5cf", "#b1bac4"],
    ["#6e7681", "#ffa198", "#56d364", "#e3b341", "#79c0ff", "#d2a8ff", "#56d4dd", "#ffffff"]),
];

export function findTheme(id: string, custom: TerminalTheme[] = []): TerminalTheme | undefined {
  return [...custom, ...builtInThemes].find((t) => t.id === id);
}

/** What `NexTerminal`'s `theme` prop takes. */
export function terminalThemeJson(t: TerminalTheme, opts: { improveContrast: boolean }) {
  return {
    foreground: t.foreground,
    background: t.background,
    cursor: t.cursor,
    cursorText: t.cursorText,
    selectionBackground: t.selection,
    selectionForeground: t.selectionText,
    ansi: t.ansi,
    boldIsBright: false,
    minimumContrast: opts.improveContrast ? 1.6 : 1,
    matchBackground: t.appearance === "dark" ? "#5c4f12" : "#fde68a",
    currentMatchBackground: "#f4d722",
  };
}

/** Chrome colours tinted by a theme ("Tint with theme"): the window ground a
 * step darker than the terminal, in its own hue (a light theme's is not
 * washed toward grey: an inactive window's opaque ground would clash with
 * the panes), panes on the theme's own background. */
export function chromeTokens(t: TerminalTheme): Record<string, string> {
  const dark = t.appearance === "dark";
  const bg = t.background;
  const fg = t.foreground;
  const ground = dark ? mix(bg, "#000000", 0.28) : mix(bg, "#000000", 0.05);
  return {
    chrome: ground,
    background: ground,
    pane: bg,
    "pane-border": mix(bg, fg, dark ? 0.09 : 0.12),
    "pane-border-active": mix(bg, fg, dark ? 0.16 : 0.2),
    tab: mix(ground, fg, dark ? 0.13 : 0.0),
    "tab-border": mix(ground, fg, dark ? 0.2 : 0.14),
    "tab-hover": mix(ground, fg, dark ? 0.07 : 0.06),
    "tab-icon": mix(ground, fg, dark ? 0.18 : 0.1),
    "settings-detail": ground,
    card: dark ? mix(bg, fg, 0.04) : mix(bg, "#ffffff", 0.25),
    field: dark ? mix(bg, fg, 0.06) : mix(bg, "#ffffff", 0.35),
    "field-border": mix(bg, fg, dark ? 0.14 : 0.12),
    "search-field": mix(bg, fg, dark ? 0.08 : 0.07),
    button: mix(bg, fg, dark ? 0.1 : 0.09),
    "segment-track": mix(bg, fg, dark ? 0.1 : 0.09),
    "segment-selected": dark ? mix(bg, fg, 0.22) : mix(bg, "#ffffff", 0.45),
    "popup-badge": mix(bg, fg, dark ? 0.12 : 0.09),
    "toggle-off": mix(bg, fg, 0.14),
    separator: mix(bg, fg, 0.1),
    border: mix(bg, fg, dark ? 0.1 : 0.12),
    "preview-border": mix(bg, fg, dark ? 0.09 : 0.11),
    sidebar: bg,
    "sidebar-border": mix(bg, fg, dark ? 0.1 : 0.12),
    "preview-well": ground,
  };
}
