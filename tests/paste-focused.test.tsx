// Paste goes where typing goes, into the focused pane, until the pointer moves
// onto another one: then into that one. The pane menu's Paste goes into the
// pane it was opened on. Each shell sets its pane's title to what it got,
// which the test reads.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/paste-focused.test.tsx

import { expect, open, test } from "nsh/test";
import { pointed, pointerLeft, pointerOver } from "../src/state/ui";

type App = Awaited<ReturnType<typeof open>>;

const LEFT = "id:pane-terminal >> nth=0";
const RIGHT = "id:pane-terminal >> nth=1";

/** Two panes side by side, the right one new and focused, the pointer over
 * the left one. */
async function start(clipboard: string): Promise<App> {
  const app = await open("./PasteHarness.tsx", {
    platform: "macos",
    width: 1200,
    height: 720,
    clipboard,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, sidebarVisible: false }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  // A tab of its own: the tests of a file share the server.
  await app.keyboard.press("cmd+t");
  await app.wait(1500);
  await app.hover(LEFT);
  await app.keyboard.press("cmd+d");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  await app.wait(1500);
  await app.hover(LEFT);
  await app.wait(300);
  return app;
}

const titled = (app: App, title: string) => app.layout(`id:pane-header >> text:${title}`);

test("Cmd+V after a split pastes into the new pane, the pointer still over the old one", async () => {
  const app = await start("printf '\\033]2;got-key\\a'; sleep 20");
  await app.keyboard.press("cmd+v");
  await app.wait(500);
  // Return reaches both shells: only the one pasted into has a command to run.
  await app.type(LEFT, "\r");
  await app.type(RIGHT, "\r");
  await app.waitFor("id:pane-header >> text:got-key", { timeout: 8000 });
  expect(titled(app, "got-key")!.x > 600).toBe(true);
}, 60000);

test("Cmd+V pastes into the pane the pointer moved onto since", async () => {
  const app = await start("printf '\\033]2;got-point\\a'; sleep 20");
  await app.hover(RIGHT);
  await app.hover(LEFT);
  await app.keyboard.press("cmd+v");
  await app.wait(500);
  await app.type(LEFT, "\r");
  await app.type(RIGHT, "\r");
  await app.waitFor("id:pane-header >> text:got-point", { timeout: 8000 });
  expect(titled(app, "got-point")!.x < 600).toBe(true);
}, 60000);

test("a pane that comes under a pointer standing still is not pointed at", () => {
  const at = { x: 100, y: 100 };
  pointerOver(1, at);
  expect(pointed.pane).toBe(1);
  // Another tab is switched to: its pane is there, the pointer has not moved.
  pointerLeft(1);
  pointerOver(2, at);
  expect(pointed.pane).toBe(null);
  // Nor by a move inside it, only by one onto another pane.
  pointerOver(2, { x: 101, y: 100 });
  expect(pointed.pane).toBe(null);
  pointerOver(3, { x: 300, y: 100 });
  expect(pointed.pane).toBe(3);
  pointerLeft(3);
  expect(pointed.pane).toBe(null);
});

test("the pane menu's Paste goes into the pane it was opened on", async () => {
  const app = await start("printf '\\033]2;got-menu\\a'; sleep 20");
  await app.rightClick("id:pane-header >> nth=0");
  await app.chooseMenuItem("Paste");
  await app.wait(500);
  await app.type(LEFT, "\r");
  await app.type(RIGHT, "\r");
  await app.waitFor("id:pane-header >> text:got-menu", { timeout: 8000 });
  expect(titled(app, "got-menu")!.x < 600).toBe(true);
}, 60000);

test("Cmd+V right after a press pastes into the pressed pane", async () => {
  const app = await start("printf '\\033]2;got-press\\a'; sleep 20");
  // (Headless, only a drag presses a terminal.)
  await app.drag(LEFT, { x: 0, y: 0 });
  await app.keyboard.press("cmd+v");
  await app.wait(500);
  await app.type(LEFT, "\r");
  await app.type(RIGHT, "\r");
  await app.waitFor("id:pane-header >> text:got-press", { timeout: 8000 });
  expect(titled(app, "got-press")!.x < 600).toBe(true);
}, 60000);
