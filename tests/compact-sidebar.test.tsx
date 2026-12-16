// Compact with the sidebar hidden: the panes take the window, and no tab
// bar comes in the sidebar's place (Comfortable moves the tabs above).
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/compact-sidebar.test.tsx

import { expect, open, test } from "nsh/test";

const start = (paneStyle: string) =>
  open("../App.tsx", {
    platform: "windows",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 6, toolbarLayout: "left", sidebarVisible: false, paneStyle }) },
  });

test("Compact keeps no tab bar when the sidebar is hidden", async () => {
  const app = await start("compact");
  await app.waitFor("id:pane-area", { timeout: 20000 });
  await app.waitUntil(() => app.count("id:pane-terminal") > 0, { timeout: 20000 });
  expect(app.count("id:tab-strip")).toBe(0);
  // At no width (a view of none has no layout).
  expect(app.layout("id:session-sidebar")?.width ?? 0).toBe(0);
  expect(app.layout("id:pane-area")!.x).toBe(0);
  expect(app.layout("id:pane-area")!.y).toBe(0);
});

test("Comfortable moves the tabs above when the sidebar is hidden", async () => {
  const app = await start("comfortable");
  await app.waitFor("id:tab-0", { timeout: 20000 });
  expect(app.count("id:tab-strip")).toBe(1);
});
