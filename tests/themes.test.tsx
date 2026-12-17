// Theme import (Ghostty, iTerm2, JSON) as pure functions, and the theme
// editor's flows through Settings ▸ Themes in a headless app.

import { expect, open, test } from "nsh/test";
import { chromeTokens, findTheme } from "../src/state/themes";
import { glassAlpha, glassGround, glassSurface } from "../src/ui/glass";
import {
  appearanceFor,
  normalizeHex,
  parseGhostty,
  parseItermColors,
  parseThemeFile,
  parseThemeJson,
  seedTheme,
  themeToJson,
  uniqueName,
} from "../src/state/themeImport";

const GHOSTTY = `# A Ghostty theme
palette = 0=#1d1f21
palette = 1=#cc6666
palette = 2=#b5bd68
palette = 3=#f0c674
palette = 4=#81a2be
palette = 5=#b294bb
palette = 6=#8abeb7
palette = 7=#c5c8c6
palette = 8=#666666
palette = 9=#d54e53
palette = 10=#b9ca4a
palette = 11=#e7c547
palette = 12=#7aa6da
palette = 13=#c397d8
palette = 14=#70c0b1
palette = 15=#eaeaea
background = 1d1f21
foreground = #C5C8C6
cursor-color = #c5c8c6
cursor-text = #1d1f21
selection-background = #373b41
selection-foreground = #c5c8c6
`;

function color(key: string, r: number, g: number, b: number) {
  return `<key>${key}</key>
  <dict>
    <key>Alpha Component</key><real>1</real>
    <key>Blue Component</key><real>${b}</real>
    <key>Color Space</key><string>sRGB</string>
    <key>Green Component</key><real>${g}</real>
    <key>Red Component</key><real>${r}</real>
  </dict>`;
}

const ITERM = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  ${color("Ansi 0 Color", 0, 0, 0)}
  ${color("Ansi 1 Color", 1, 0, 0)}
  ${color("Ansi 9 Color", 1, 0.5, 0.5)}
  ${color("Background Color", 1, 1, 1)}
  ${color("Foreground Color", 0.2, 0.2, 0.2)}
  ${color("Cursor Color", 0, 0, 1)}
  ${color("Cursor Text Color", 1, 1, 1)}
  ${color("Selection Color", 0.7, 0.8, 1)}
  ${color("Selected Text Color", 0, 0, 0)}
</dict>
</plist>`;

test("normalizeHex reads #rgb, #rrggbb, #rrggbbaa and bare hex", () => {
  expect(normalizeHex("#ABC")).toBe("#aabbcc");
  expect(normalizeHex("1d1f21")).toBe("#1d1f21");
  expect(normalizeHex("#11223380")).toBe("#112233");
  expect(normalizeHex("red")).toBe(null);
  expect(normalizeHex(42)).toBe(null);
});

test("appearance follows the background", () => {
  expect(appearanceFor("#ffffff")).toBe("light");
  expect(appearanceFor("#fff3d6")).toBe("light");
  expect(appearanceFor("#0f1217")).toBe("dark");
  expect(appearanceFor("#1a1d1f")).toBe("dark");
});

test("parses a Ghostty theme file", () => {
  const t = parseGhostty(GHOSTTY, "Tomorrow Night");
  expect(t.name).toBe("Tomorrow Night");
  expect(t.appearance).toBe("dark");
  expect(t.background).toBe("#1d1f21");
  expect(t.foreground).toBe("#c5c8c6");
  expect(t.cursor).toBe("#c5c8c6");
  expect(t.cursorText).toBe("#1d1f21");
  expect(t.selection).toBe("#373b41");
  expect(t.selectionText).toBe("#c5c8c6");
  expect(t.ansi.length).toBe(16);
  expect(t.ansi[1]).toBe("#cc6666");
  expect(t.ansi[15]).toBe("#eaeaea");
  expect(t.builtIn).toBe(false);
});

test("a Ghostty file missing colours is completed", () => {
  const t = parseGhostty("background = #fafafa\nforeground = #222222\npalette = 1=#aa0000\n", "Sparse");
  expect(t.appearance).toBe("light");
  expect(t.cursor).toBe("#222222");
  expect(t.cursorText).toBe("#fafafa");
  expect(t.ansi.length).toBe(16);
  expect(t.ansi[0]).toBe(seedTheme("light", "x").ansi[0]);
  // The bright red, missing, comes from the standard one.
  expect(t.ansi[9]).not.toBe(seedTheme("light", "x").ansi[9]);
});

test("a file with no colours is refused", () => {
  expect(() => parseGhostty("font-size = 13\n", "Nope")).toThrow("no theme colors");
  expect(() => parseThemeFile("empty.conf", "  ")).toThrow("empty");
});

test("parses an iTerm2 .itermcolors file", () => {
  const t = parseItermColors(ITERM, "Paper");
  expect(t.appearance).toBe("light");
  expect(t.background).toBe("#ffffff");
  expect(t.foreground).toBe("#333333");
  expect(t.cursor).toBe("#0000ff");
  expect(t.selection).toBe("#b3ccff");
  expect(t.selectionText).toBe("#000000");
  expect(t.ansi[0]).toBe("#000000");
  expect(t.ansi[1]).toBe("#ff0000");
  expect(t.ansi[9]).toBe("#ff8080");
});

test("JSON round-trips, with ansiBright and selectedText accepted", () => {
  const seed = seedTheme("dark", "abc", "Mine");
  const back = parseThemeJson(themeToJson(seed));
  expect(back.name).toBe("Mine");
  expect(back.ansi).toEqual(seed.ansi);
  expect(back.selectionText).toBe(seed.selectionText);
  const split = parseThemeJson(
    JSON.stringify({ name: "Split", background: "#000000", foreground: "#ffffff", ansi: seed.ansi.slice(0, 8), ansiBright: seed.ansi.slice(8), selectedText: "#123456" }),
  );
  expect(split.ansi).toEqual(seed.ansi);
  expect(split.selectionText).toBe("#123456");
  expect(() => parseThemeJson("{ nope")).toThrow("not valid JSON");
  expect(() => parseThemeJson("{}")).toThrow("not a terminal theme");
});

test("parseThemeFile picks the format by content and names by file", () => {
  expect(parseThemeFile("Tomorrow Night", GHOSTTY).name).toBe("Tomorrow Night");
  expect(parseThemeFile("/Users/me/Paper.itermcolors", ITERM).name).toBe("Paper");
  expect(parseThemeFile("x.json", '{"name":"J","background":"#fff","foreground":"#000"}').name).toBe("J");
});

test("the editor's seeds are Nex's", () => {
  const light = seedTheme("light", "l");
  expect(light.name).toBe("Untitled Light Theme");
  expect([light.background, light.foreground, light.cursor, light.cursorText, light.selection, light.selectionText]).toEqual([
    "#ffffff",
    "#1f2328",
    "#0969da",
    "#b6d8ff",
    "#1f2328",
    "#ffffff",
  ]);
  const dark = seedTheme("dark", "d");
  expect(dark.name).toBe("Untitled Dark Theme");
  expect(dark.background).toBe("#0d1117");
  expect(dark.ansi[15]).toBe("#ffffff");
});

test("uniqueName numbers repeats", () => {
  expect(uniqueName("A", ["b"])).toBe("A");
  expect(uniqueName("A", ["a", "A 2"])).toBe("A 3");
});

test("New, edit a colour, Save & Apply: saved, persisted and in use", async () => {
  const app = await open("./ThemesHarness.tsx", { platform: "macos", width: 900, height: 900 });
  await app.press("id:theme-new-dark");
  await app.waitFor("id:theme-editor");
  expect(app.value("id:theme-name")).toBe("Untitled Dark Theme");
  expect(app.shows("text:Dark Theme")).toBe(true);
  expect(app.enabled("id:theme-revert")).toBe(false);
  await app.clear("id:theme-name");
  await app.type("id:theme-name", "Night Owl");
  expect(app.enabled("id:theme-revert")).toBe(true);
  await app.press("id:theme-save");
  await app.waitFor("id:theme-editor", { state: "gone" });
  await app.waitFor("text:Night Owl");
  await app.waitUntil(() => (app.storage()["nex.themes.v1"] ?? "").includes("Night Owl"));
  const saved = JSON.parse(app.storage()["nex.themes.v1"]);
  expect(saved.themes.length).toBe(1);
  expect(saved.themes[0].background).toBe("#0d1117");
});

test("Cancel discards a new theme", async () => {
  const app = await open("./ThemesHarness.tsx", { platform: "macos", width: 900, height: 900 });
  await app.press("id:theme-new-light");
  await app.waitFor("id:theme-editor");
  expect(app.shows("text:Light Theme")).toBe(true);
  await app.press("id:theme-cancel");
  await app.waitFor("id:theme-editor", { state: "gone" });
  expect(app.shows("text:Untitled Light Theme")).toBe(false);
  expect(app.storage()["nex.themes.v1"]).toBe(undefined);
});

test("saved themes load at startup, and Import adds a picked file", async () => {
  const stored = { version: 1, themes: [{ id: "custom-1", ...JSON.parse(themeToJson(seedTheme("light", "custom-1", "Morning"))) }] };
  const app = await open("./ThemesHarness.tsx", { platform: "macos", width: 900, height: 900, storage: { "nex.themes.v1": JSON.stringify(stored) } });
  await app.waitFor("text:Morning");
  app.onPick(() => [{ name: "Tomorrow Night", data: new TextEncoder().encode(GHOSTTY) }]);
  await app.press("id:theme-import");
  await app.waitFor("text:Tomorrow Night");
  await app.waitUntil(() => (app.storage()["nex.themes.v1"] ?? "").includes("Tomorrow Night"));
  expect(JSON.parse(app.storage()["nex.themes.v1"]).themes.length).toBe(2);
});

test("terminal panes stay opaque under glass and chrome keeps its theme tint", () => {
  expect(glassAlpha.pane).toBe(1);
  expect(glassAlpha.paneLight).toBe(1);
  const buttercream = findTheme("buttercream-diner")!;
  expect(buttercream.background).toBe("#faf5e7");
  // Light theme cards and controls are tinted with the theme instead of stark white/grey.
  const tokens = chromeTokens(buttercream);
  expect(tokens.card).not.toBe("#ffffff");
  expect(tokens.field).not.toBe("#ffffff");
  expect(tokens.button).toBeDefined();
  expect(tokens["sidebar-border"]).toBeDefined();
  // Inactive windows stay opaque in the chrome's own colour.
  expect(glassGround("#f2e7cb", false)).toEqual({ backgroundColor: "#f2e7cb" });
  expect(glassSurface("#f2e7cb", 0.72, false)).toEqual({ backgroundColor: "#f2e7cb" });
  // Active glass ground/surface keeps a translucent chrome wash (never transparent on macOS).
  const activeLight = glassGround("#f2e7cb", true);
  expect(activeLight.backgroundColor).not.toBe("transparent");
  expect(activeLight.backgroundColor).toContain("rgba(242, 231, 203,");
  const activeSurface = glassSurface("#f2e7cb", 0.72, true);
  expect(activeSurface.backgroundColor).not.toBe("transparent");
  expect(activeSurface.backgroundColor).toContain("rgba(242, 231, 203,");
});
