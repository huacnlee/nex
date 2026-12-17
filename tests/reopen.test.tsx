// A press on the Dock icon brings the closed main window back, with its
// terminals.
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/reopen.test.tsx

import { expect, open, test } from "nsh/test";

test("the Dock icon brings the main window back", async () => {
  const app = await open("../App.tsx", {
    width: 1000,
    height: 640,
    platform: "macos",
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7 }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  const main = app.window("main");

  await main.pressClose();
  expect(main.state()).toBe(null);
  await app.reopen();
  expect(main.state()?.focused).toBe(true);
  await app.waitFor("id:pane-terminal", { timeout: 8000 });
}, 40000);
