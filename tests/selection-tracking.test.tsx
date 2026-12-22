// A click in a program that has the mouse (Claude Code) goes to it, and ends
// Nex's own selection: after Select All, nothing else would.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/selection-tracking.test.tsx

import { open, test } from "nsh/test";

test("a click a program takes clears the selection", async () => {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, sidebarVisible: false, revision: 7 }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  await app.type("id:pane-terminal", "printf '\\e[?1000h\\e[?1006h\\e]2;tracker\\a'; sleep 60");
  await app.keyboard.press("enter");
  await app.waitFor("text:tracker", { timeout: 8000 });
  // The header's menu offers Copy only with a selection.
  const selected = async () => {
    await app.rightClick("id:pane-header");
    const copy = app.menu()!.find((m) => m.label === "Copy")!;
    await app.closeMenu();
    return !copy.disabled;
  };
  await app.keyboard.press("cmd+a");
  if (!(await selected())) throw new Error("Select All selected nothing");
  // (Headless, only a drag presses a terminal.)
  await app.drag("id:pane-terminal", { x: 20, y: 0 }, { hold: 50 });
  if (await selected()) throw new Error("the click left the selection");
}, 60000);
