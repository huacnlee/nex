// Scroll positions in Settings and the Command Palette. Run isolated from
// the machine's own server:
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/scroll.test.tsx

import { expect, open, test } from "nsh/test";

const saved = { onboarded: true, keymap: "default", sidebarVisible: false, revision: 5 };

async function start() {
  const app = await open("../App.tsx", {
    width: 1302,
    height: 760,
    platform: "windows",
    storage: { "nex.settings.v1": JSON.stringify(saved) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  return app;
}

test("a Settings page opens at its top after another page was scrolled to its end", async () => {
  const app = await start();
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", "settings");
  await app.press("id:palette-row-app.settings");
  await app.press("id:settings-nav-terminal");
  await app.waitFor("id:terminal-font-choose");
  const top = app.layout("id:terminal-font-choose")!.y;

  await app.press("id:settings-nav-shortcuts");
  await app.scroll("id:settings-scroll", 20000);
  await app.press("id:settings-nav-terminal");
  await app.waitFor("id:terminal-font-choose");
  expect(app.layout("id:terminal-font-choose")!.y).toBe(top);
}, 120000);

test("the Command Palette keeps the list where the wheel left it", async () => {
  const app = await start();
  await app.press("id:toolbar-palette");
  await app.waitFor("id:command-palette");
  const first = "id:palette-row-session.change";
  await app.waitFor(first);
  const before = app.layout(first)!.y;
  await app.wheel(first, { y: 200 });
  const scrolled = app.layout(first)!.y;
  expect(scrolled).toBeLessThan(before);
  // The rows are rebuilt as the model behind them changes, with the same
  // selection, while the list rests.
  await app.wait(5000);
  expect(app.layout(first)!.y).toBe(scrolled);
});
