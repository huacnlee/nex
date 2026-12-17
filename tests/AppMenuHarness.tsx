// The application menu alone, for tests/app-menu.test.tsx: sets it as the
// app does and reports what it holds, or the error setting it raised.

import { effect, mount, signal, Text, untracked, View } from "nsh";
import { Menu, type MenuItem } from "nsh/desktop";
import { appMenuItems, menuShortcuts } from "../src/state/appMenu";
import { label } from "../src/state/commands";
import { setSetting } from "../src/state/settings";

const result = signal("pending");

type Item = MenuItem | null | undefined | false;

/** Every action item, submenus walked. */
function actions(items: readonly Item[], out: Extract<MenuItem, { label?: string }>[] = []) {
  for (const i of items) {
    if (!i || "type" in i) continue;
    if (i.submenu) actions(i.submenu, out);
    else out.push(i);
  }
  return out;
}

function check(): string {
  const items = appMenuItems();
  Menu.setApplicationMenu(items);
  const all = actions(items);
  const shown = all.filter((i) => i.shortcut).map((i) => label(i.shortcut!));
  const dupes = shown.filter((k, n) => shown.indexOf(k) !== n);
  if (dupes.length) return `duplicate shortcuts: ${dupes.join(" ")}`;
  // Every key the keymap binds to a command shows on a menu item.
  const missing = [...menuShortcuts().values()].map(label).filter((k) => !shown.includes(k));
  if (missing.length) return `missing shortcuts: ${missing.join(" ")}`;
  const sidebar = all.find((i) => i.label === "Hide Sidebar" || i.label === "Show Sidebar")?.label;
  return `ok; ${sidebar}`;
}

/** The step the test picked with a button. */
const step = signal("default");

effect(() => {
  const s = step();
  untracked(() => {
    try {
      if (s === "omarchy") setSetting("keymap", "omarchy");
      if (s === "omarchy-alt") {
        setSetting("keymap", "omarchy");
        setSetting("superKey", "alt");
      }
      if (s === "hide-sidebar") setSetting("sidebarVisible", false);
      result.set(`${s}: ${check()}`);
    } catch (e) {
      result.set(`${s}: error ${String(e)}`);
    }
  });
});

mount(() => (
  <View class="flex-1 p-4 gap-2">
    <Text>{result()}</Text>
    {["default", "omarchy", "omarchy-alt", "hide-sidebar"].map((s) => (
      <View role="button" testID={`step-${s}`} accessibilityLabel={s} onPress={() => step.set(s)} style={{ height: 24 }}>
        <Text>{s}</Text>
      </View>
    ))}
  </View>
));
