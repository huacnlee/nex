// The keyboard goes back to the focused pane's terminal when a dialog over
// the panes closes, however it was closed: pressing one of its buttons takes
// the keyboard from the terminal.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/dialog-focus.test.tsx

import { expect, open, test } from "nsh/test";

type App = Awaited<ReturnType<typeof open>>;

async function start(opts: { granted: boolean; running?: boolean }) {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, closeConfirm: "always", sidebarVisible: false }) },
    modules: {
      "nex-native": { "Nex.fullDiskAccess": opts.granted, "Nex.fullDiskAccessProbe": "/", "Nex.hasChildren": opts.running ?? false },
      // An installed Nex: only that asks for the disk access.
      "nsh/updater": { shellInfo: { version: "9.9.9", build: 1 }, checkForUpdate: () => null },
    },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  return app;
}

/** Types without pressing the terminal first, and waits for the shell to
 * name the tab after what it read. */
async function typesIntoTerminal(app: App, word: string) {
  for (const c of `printf '\\e]2;${word}-%s\\a' ok; sleep 5`) await app.keyboard.press(c === " " ? "space" : c);
  await app.keyboard.press("enter");
  await app.waitFor(`text:${word}-ok`, { timeout: 10000 });
}

test("Not Now gives the keyboard back to the terminal", async () => {
  const app = await start({ granted: false });
  await app.waitFor("id:disk-access", { timeout: 10000 });
  await app.press("id:disk-access-later");
  await app.waitUntil(() => !app.shows("id:disk-access"));
  await typesIntoTerminal(app, "later");
});

test("keeping a tab gives the keyboard back to the terminal", async () => {
  const app = await start({ granted: true, running: true });
  await app.hover("id:tab-0");
  await app.press("id:tab-close-0");
  await app.waitFor("id:confirm-close");
  await app.press("id:confirm-keep");
  await app.waitUntil(() => !app.shows("id:confirm-close"));
  await typesIntoTerminal(app, "kept");
});
