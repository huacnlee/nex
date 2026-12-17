// The person's own themes (made in the theme editor or imported), kept in
// Storage under "nex.themes.v1", and the editor's draft: a theme being
// edited sits in `customThemes` as `draft:…` while "Preview" is on, so the
// terminals show it live, and is never saved as it is.

import { computed, signal, Storage, untracked } from "nsh";
import { customThemes, previewTheme } from "./appearance";
import { setSetting, settings } from "./settings";
import { builtInThemes, type TerminalTheme } from "./themes";
import { appearanceFor, seedTheme, themeFromObject, uniqueName } from "./themeImport";

export const THEMES_KEY = "nex.themes.v1";
const DRAFT_ID = "draft:editor";

export function isDraft(id: string): boolean {
  return id.startsWith("draft:");
}

/** The saved custom themes (no draft). */
export const savedThemes = computed(() => customThemes().filter((t) => !isDraft(t.id)));

let loaded = false;

/** Reads the saved themes into `customThemes` (once, at startup). */
export async function loadCustomThemes(): Promise<void> {
  if (loaded) return;
  loaded = true;
  try {
    const text = await Storage.getItem(THEMES_KEY);
    if (!text) return;
    const data = JSON.parse(text);
    const list: unknown[] = Array.isArray(data?.themes) ? data.themes : [];
    const themes: TerminalTheme[] = [];
    for (const raw of list) {
      const id = (raw as any)?.id;
      if (typeof id !== "string" || !id || isDraft(id) || themes.some((t) => t.id === id)) continue;
      const t = themeFromObject(raw, id);
      if (t) themes.push(t);
    }
    customThemes.update((now) => [...themes, ...now.filter((t) => isDraft(t.id))]);
  } catch {
    // A damaged entry leaves the custom themes empty.
  }
}

function persist() {
  const themes = untracked(savedThemes).map((t) => ({
    id: t.id,
    name: t.name,
    background: t.background,
    foreground: t.foreground,
    cursor: t.cursor,
    cursorText: t.cursorText,
    selection: t.selection,
    selectionText: t.selectionText,
    ansi: t.ansi,
    ...(t.tokens ? { tokens: t.tokens } : {}),
  }));
  Storage.setItem(THEMES_KEY, JSON.stringify({ version: 1, themes })).catch(() => {});
}

/** A fresh id for a custom theme. */
export function newThemeId(): string {
  const taken = new Set([...untracked(customThemes), ...builtInThemes].map((t) => t.id));
  for (;;) {
    const id = `custom-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;
    if (!taken.has(id)) return id;
  }
}

/** Every theme's name, but `exceptId`'s: what a new name must not repeat. */
export function takenNames(exceptId?: string): string[] {
  return [...untracked(savedThemes), ...builtInThemes].filter((t) => t.id !== exceptId).map((t) => t.name);
}

/** Adds the theme or replaces the one of its id, and saves. Its appearance
 * follows its background. */
export function saveCustomTheme(theme: TerminalTheme): TerminalTheme {
  const t: TerminalTheme = { ...theme, appearance: appearanceFor(theme.background), builtIn: false, ansi: [...theme.ansi] };
  customThemes.update((list) => (list.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...list, t]));
  persist();
  return t;
}

/** Removes a custom theme; an appearance that used it goes back to its
 * default. */
export function deleteCustomTheme(id: string) {
  customThemes.update((list) => list.filter((t) => t.id !== id));
  persist();
  const s = untracked(settings);
  if (s.lightTheme === id) setSetting("lightTheme", "merino-light");
  if (s.darkTheme === id) setSetting("darkTheme", "merino-dark");
}

/** Saves an imported theme under a fresh id and a name no other theme has. */
export function addImportedTheme(theme: TerminalTheme): TerminalTheme {
  return saveCustomTheme({ ...theme, id: newThemeId(), name: uniqueName(theme.name, takenNames()) });
}

/** Shows `theme` in the terminals while it is edited (or nothing). */
export function setDraftPreview(theme: TerminalTheme | null) {
  untracked(() => {
    if (!theme) {
      if (previewTheme() === DRAFT_ID) previewTheme.set(null);
      if (customThemes().some((t) => t.id === DRAFT_ID)) customThemes.update((list) => list.filter((t) => t.id !== DRAFT_ID));
      return;
    }
    const draft: TerminalTheme = { ...theme, id: DRAFT_ID, appearance: appearanceFor(theme.background), builtIn: false };
    customThemes.update((list) => [...list.filter((t) => t.id !== DRAFT_ID), draft]);
    if (previewTheme() !== DRAFT_ID) previewTheme.set(DRAFT_ID);
  });
}

/** The theme editor sheet: what it edits, and whether it is a new theme. */
export interface ThemeEditorState {
  theme: TerminalTheme;
  isNew: boolean;
}

export const themeEditor = signal<ThemeEditorState | null>(null);

/** Opens the editor on a new theme for `appearance`, seeded as Rex seeds it. */
export function newTheme(appearance: "light" | "dark") {
  const seed = seedTheme(appearance, newThemeId());
  themeEditor.set({ theme: { ...seed, name: uniqueName(seed.name, takenNames()) }, isNew: true });
}

/** Opens the editor on a saved custom theme. */
export function editTheme(id: string) {
  const t = untracked(savedThemes).find((x) => x.id === id);
  if (t) themeEditor.set({ theme: t, isNew: false });
}

/** Opens the editor on a copy of any theme (a built-in's starting point). */
export function duplicateTheme(source: TerminalTheme) {
  themeEditor.set({
    theme: { ...source, id: newThemeId(), name: uniqueName(`${source.name} Copy`, takenNames()), builtIn: false, ansi: [...source.ansi] },
    isNew: true,
  });
}

export function closeThemeEditor() {
  setDraftPreview(null);
  themeEditor.set(null);
}
