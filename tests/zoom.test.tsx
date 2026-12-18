// ⌘= / ⌘- / ⌘0 zoom the whole window: the interface's text and the terminal
// grow together, and the zoom is saved.
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/zoom.test.tsx

import { expect, open, test } from "nsh/test";

const KEY = "nex.settings.v1";
const saved = { onboarded: true, keymap: "default", sidebarVisible: false, revision: 8 };

const zoom = (app: any) => JSON.parse(app.storage()[KEY] ?? "{}").zoom ?? 100;

/** The height of a command's title in the palette. */
async function titleHeight(app: any): Promise<number> {
  await app.keyboard.press("cmd+shift+p");
  await app.type("id:palette-input", "increase font");
  await app.waitFor("text:Increase Font Size", { timeout: 5000 });
  const h = app.layout("text:Increase Font Size")!.height;
  await app.keyboard.press("escape");
  await app.waitUntil(() => !app.shows("id:palette-input"), { timeout: 5000 });
  return h;
}

test("zooming in grows the interface's text; ⌘0 puts it back", async () => {
  const app = await open("../App.tsx", { width: 1200, height: 720, platform: "macos", storage: { [KEY]: JSON.stringify(saved) } });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  const before = await titleHeight(app);
  await app.keyboard.press("cmd+=");
  await app.keyboard.press("cmd+=");
  await app.waitUntil(() => zoom(app) === 120, { timeout: 5000 });
  expect((await titleHeight(app)) > before).toBe(true);
  await app.keyboard.press("cmd+-");
  await app.waitUntil(() => zoom(app) === 110, { timeout: 5000 });
  await app.keyboard.press("cmd+0");
  await app.waitUntil(() => zoom(app) === 100, { timeout: 5000 });
  expect(await titleHeight(app)).toBe(before);
  app.dispose();
});
