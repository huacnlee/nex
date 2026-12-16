// Omarchy's keys and what Super stands for.

import { expect, test } from "nsh/test";
import { commandsById, keymapBindings, withSuper } from "../src/state/commands";

const keys = (id: string, superKey: "super" | "alt" | "ctrl+alt" = "super") => keymapBindings(commandsById.get(id)!, "omarchy", superKey);

test("Omarchy: panes, tabs and sessions on Super", () => {
  // Splitting is Super+Enter alone.
  expect(keys("pane.splitBestFit")).toEqual(["super+enter"]);
  expect(keys("pane.splitRight")).toEqual([]);
  expect(keys("pane.splitDown")).toEqual([]);
  expect(keys("pane.close")[0]).toBe("super+w");
  expect(keys("pane.focusLeft")[0]).toBe("super+left");
  expect(keys("pane.focusDown")[0]).toBe("super+down");
  expect(keys("window.toggleFullScreen")[0]).toBe("super+f");
  expect(keys("tab.new")[0]).toBe("super+t");
  expect(keys("session.new")[0]).toBe("super+n");
  expect(keys("tab.goTo1")[0]).toBe("super+1");
  expect(keys("app.settings")[0]).toBe("super+,");
  // The Command Palette keeps its Default key.
  expect(keys("app.commandPalette").some((k) => k.includes("super"))).toBe(false);
});

test("Super+O pops the pane out (zoom), and shown keys say Super", async () => {
  expect(keys("pane.zoom")[0]).toBe("super+o");
  const { bindingsOf } = await import("../src/state/commands");
  const { setSetting } = await import("../src/state/settings");
  setSetting("keymap", "omarchy");
  setSetting("superKey", "alt");
  expect(bindingsOf(commandsById.get("tab.new")!)[0]).toBe("super+t");
});

test("Super can stand for Alt or Ctrl+Alt", () => {
  expect(keys("pane.splitBestFit", "alt")[0]).toBe("alt+enter");
  expect(keys("pane.moveLeft", "ctrl+alt")[0]).toBe("ctrl+alt+shift+left");
  // A key that already has Alt would collide (Super+Alt+F as Super+F): unbound.
  expect(withSuper("super+alt+f", "alt")).toBe(null);
  expect(keys("pane.zoom", "alt").includes("alt+f")).toBe(false);
  expect(withSuper("ctrl+shift+p", "alt")).toBe("ctrl+shift+p");
});
