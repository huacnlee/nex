// An inactive pane's buttons (split, zoom, close) come with the pointer:
// over its terminal, not only over its header. The terminal is a native
// view, so this needs a real window (headless, its parent hears the enter).
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/hover.test.tsx --target windows

import { open, test } from "nsh/test";

test("hovering an inactive pane's terminal shows its buttons", async () => {
  const app = await open("../App.tsx", {
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, revision: 4 }) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  await app.press("label:Split Right (Ctrl+Shift+D)");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  // The pointer off the panes: only the focused (new, right) pane's buttons.
  await app.hover("id:tab-0");
  await app.waitUntil(() => app.count("id:pane-close") === 1, { timeout: 5000 });
  // Over the left pane's terminal: its buttons too, and still on its header.
  await app.hover("id:pane-terminal >> nth=0");
  await app.waitUntil(() => app.count("id:pane-close") === 2, { timeout: 5000 });
  await app.hover("id:pane-header >> nth=0");
  await app.wait(300);
  await app.waitUntil(() => app.count("id:pane-close") === 2, { timeout: 5000 });
});

