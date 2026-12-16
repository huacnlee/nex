// Split Best Fit (Omarchy's Super+Enter) opens where the pointer is: the
// pane under it, else the focused one. Pointer hover needs a real window.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/split-hovered.test.tsx --target windows

import { open, test } from "nsh/test";

test("Split Best Fit splits the pane under the pointer, else the focused one", async () => {
  const app = await open("../App.tsx", {
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, revision: 4 }) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  await app.press("label:Split Right (Ctrl+Shift+D)");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  // The right pane has the focus; the pointer is over the left one.
  const right = app.layout("id:pane-header >> nth=1")!;
  await app.hover("id:pane-terminal >> nth=0");
  await app.wait(300);
  await app.keyboard.press("ctrl+shift+enter");
  await app.waitUntil(() => app.count("id:pane-header") === 3, { timeout: 10000 });
  // The right pane kept its width (within the gaps' rounding), not halved:
  // it was the left one that split.
  const last = app.layout("id:pane-header >> nth=2")!;
  if (Math.abs(last.width - right.width) > 10) throw new Error(`the right pane was split: ${JSON.stringify({ right, last })}`);
});
