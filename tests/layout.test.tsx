// Toolbar layout: the tabs above or below the panes, or in the sidebar on
// the left or the right.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/layout.test.tsx

import { expect, open, test } from "nsh/test";

const start = (layout: string) =>
  open("../App.tsx", {
    platform: "windows",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 6, toolbarLayout: layout }) },
  });

test("Left and Right put the sidebar on that side, its edge toward the panes", async () => {
  const left = await start("left");
  await left.waitFor("id:sidebar-tab-0", { timeout: 20000 });
  const l = left.layout("id:session-sidebar")!;
  expect(l.x).toBe(0);
  expect(left.layout("id:pane-area")!.x > l.x).toBe(true);

  const right = await start("right");
  await right.waitFor("id:sidebar-tab-0", { timeout: 20000 });
  const r = right.layout("id:session-sidebar")!;
  expect(r.x + r.width).toBe(1200);
  expect(right.layout("id:pane-area")!.x < r.x).toBe(true);
  // Its edge resizes it from the panes' side: dragging left widens it.
  await right.drag("id:sidebar-resize", { x: -40, y: 0 }, { hold: 120 });
  await right.waitUntil(() => right.layout("id:session-sidebar")!.width === 300, { timeout: 5000 });
});

test("Above and Below put the tab bar over or under the panes", async () => {
  const above = await start("above");
  await above.waitFor("id:tab-0", { timeout: 20000 });
  expect(above.count("id:session-sidebar")).toBe(0);
  expect(above.layout("id:tab-strip")!.y < above.layout("id:pane-area")!.y).toBe(true);

  const below = await start("below");
  await below.waitFor("id:tab-0", { timeout: 20000 });
  expect(below.layout("id:tab-strip")!.y > below.layout("id:pane-area")!.y).toBe(true);
  // The sidebar button brings the sidebar in, on the left.
  await below.press("id:session-pill");
  await below.waitFor("id:sidebar-tab-0", { timeout: 5000 });
  expect(below.layout("id:session-sidebar")!.x).toBe(0);
});

test("a hidden sidebar (before layouts) opens as Above", async () => {
  const app = await open("../App.tsx", {
    platform: "windows",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 4, sidebarVisible: false, toolbarLayout: "leftSide" }) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  expect(app.count("id:session-sidebar")).toBe(0);
  // The tabs are in the bar above the panes.
  expect(app.layout("id:tab-strip")!.y < app.layout("id:pane-area")!.y).toBe(true);
});
