// A window opened for a program (`nex -e btop`) closes when the program
// ends, not when its tab moves to another session.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/launch-move.test.tsx

import { expect, open, test } from "nsh/test";

async function start(launch: object | null) {
  const quits: number[] = [];
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, toolbarLayout: "left", sidebarVisible: true }) },
    modules: { "nex-native": { "Nex.launch": launch, "Nex.quit": () => void quits.push(1) } },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  return { app, quits };
}

/** The window learns its program's session from the next change of the
 * sessions after the launch: a name makes one. */
async function nameTab(app: Awaited<ReturnType<typeof open>>, name: string) {
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", "rename tab");
  await app.press("id:palette-row-tab.rename");
  await app.type("id:palette-input", name);
  await app.keyboard.press("enter");
  await app.waitFor(`role:tab[${name}]`, { timeout: 5000 });
}

test("the window of a program stays when its tab moves to another session", async () => {
  // The tests share a server: a session for the tab to go to.
  await start(null);
  const { app, quits } = await start({ command: ["/bin/sh", "-c", "sleep 60"], cwd: null, title: "job" });
  await app.waitFor("label:Session job", { timeout: 10000 });
  await nameTab(app, "job tab");
  await app.wait(500);
  const tabs = app.count("role:tab");
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", "move tab to previous session");
  await app.press("id:palette-row-tab.toPreviousSession");
  await app.waitUntil(() => app.accessibility("label:Session job")!.selected === false, { timeout: 5000 });
  // Closed without its tab, it takes the window along no more than the move did.
  await app.rightClick("label:Session job");
  await app.chooseMenuItem("Close Session");
  await app.waitUntil(() => app.count("label:Session job") === 0, { timeout: 5000 });
  await app.wait(500);
  expect(quits.length).toBe(0);
  expect(app.count("role:tab")).toBe(tabs);
}, 60000);

test("the window of a program closes when the program ends", async () => {
  const { app, quits } = await start({ command: ["/bin/sh", "-c", "sleep 6"], cwd: null, title: "short" });
  await app.waitFor("label:Session short", { timeout: 10000 });
  await nameTab(app, "short tab");
  await app.waitUntil(() => app.count("label:Session short") === 0, { timeout: 15000 });
  await app.wait(500);
  expect(quits.length).toBe(1);
}, 60000);
