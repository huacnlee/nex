// The Omarchy system theme: nex-native's reading made a terminal theme, and
// its tile in Settings ▸ Themes on an Omarchy desktop.

import { expect, open, test } from "nsh/test";
import { omarchyThemeFrom } from "../src/state/omarchyTheme";
import { MIDNIGHT } from "./fixtures/omarchy";

test("nex-native's reading becomes the omarchy theme", () => {
  const t = omarchyThemeFrom(MIDNIGHT)!;
  expect(t.id).toBe("omarchy");
  expect(t.name).toBe("Midnight");
  expect(t.appearance).toBe("dark");
  expect(t.ansi.length).toBe(16);
  expect(t.selection).toBe("#333333");
});

test("a palette without a selection gets one, and no theme is none", () => {
  const light = omarchyThemeFrom({ ...MIDNIGHT, appearance: "light", background: "#ffffff", selection: null })!;
  expect(light.appearance).toBe("light");
  expect(light.selection.startsWith("#")).toBe(true);
  expect(omarchyThemeFrom(null)).toBe(null);
  expect(omarchyThemeFrom({ ...MIDNIGHT, ansi: MIDNIGHT.ansi.slice(0, 8) })).toBe(null);
});

test("Settings ▸ Themes offers the system theme, and choosing it uses it", async () => {
  const app = await open("./OmarchyThemeHarness.tsx", { platform: "linux", width: 900, height: 900 });
  await app.waitFor("text:System");
  await app.waitFor("text:Midnight");
  expect(app.shows("text:active merino-light")).toBe(true);
  await app.press("id:theme-row-light >> label:Midnight");
  await app.waitUntil(() => (app.storage()["nex.settings.v1"] ?? "").includes('"omarchy"'));
  await app.waitFor("text:active omarchy");
});
