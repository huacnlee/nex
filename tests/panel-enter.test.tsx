// A popover is drawn unseen before it fades in: drawn whole first, it
// flashed for a frame.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/panel-enter.test.tsx

import { expect, open, test } from "nsh/test";

async function start(animationStyle: string) {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, toolbarLayout: "above", sidebarVisible: false, animationStyle }) },
    clock: {},
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  return app;
}

test("the session list is drawn unseen, then shows", async () => {
  const app = await start("snappy");
  app.clock!.pause();
  await app.press("id:session-pill");
  expect(app.viewStyle("id:session-switcher")!.opacity).toBe(0);
  app.clock!.resume();
  await app.wait(400);
  expect(app.viewStyle("id:session-switcher")!.opacity).toBe(1);
}, 60000);

test("with animations off it shows at once", async () => {
  const app = await start("off");
  await app.press("id:session-pill");
  expect(app.viewStyle("id:session-switcher")!.opacity).toBe(1);
}, 60000);
