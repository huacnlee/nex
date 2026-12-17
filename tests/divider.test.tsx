// Dragging the edge between two panes: the pointer passes over the panes
// beside it, which must not put up and take down their buttons at each step.
// Pointer hover needs a real window.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/divider.test.tsx --target macos

import { expect, open, test } from "nsh/test";

test("dragging the edge between panes resizes them, and hover is back after it", async () => {
  const app = await open("../App.tsx", {
    width: 1200,
    height: 720,
    platform: "macos",
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: true, revision: 5 }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  await app.wait(500);
  await app.keyboard.press("cmd+d");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  await app.waitFor("id:divider--0");
  const width = () => app.layout("id:pane-header >> nth=0")!.width;
  const before = width();
  await app.drag("id:divider--0", { x: -150, y: 0 });
  await app.waitUntil(() => Math.abs(before - width() - 150) < 12, { timeout: 5000 });
  // Only the focused (right) pane's buttons while the pointer is on neither.
  await app.hover("id:divider--0");
  await app.waitUntil(() => app.count("id:pane-close") === 1, { timeout: 5000 });
  await app.hover("id:pane-terminal >> nth=0");
  await app.waitUntil(() => app.count("id:pane-close") === 2, { timeout: 5000 });
  expect(app.count("id:pane-header")).toBe(2);
}, 60000);
