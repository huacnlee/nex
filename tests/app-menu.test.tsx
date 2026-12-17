// The macOS application menu: NSH takes it in each keymap, every command's
// shortcut shows on one item and no key on two, toggles say what they do.

import { expect, open, test } from "nsh/test";

const MAC = { platform: "macos", width: 600, height: 400 } as const;

/** The harness's report for `step`, once it has one. */
async function report(app: Awaited<ReturnType<typeof open>>, step: string): Promise<string> {
  for (let i = 0; i < 100; i++) {
    const line = app.texts().find((t) => t.startsWith(`${step}: `));
    if (line) return line;
    await app.wait(50);
  }
  return `${step}: no report`;
}

test("the application menu shows every shortcut once, in each keymap", async () => {
  const app = await open("./AppMenuHarness.tsx", MAC);
  expect(await report(app, "default")).toBe("default: ok; Hide Sidebar");
  for (const step of ["omarchy", "omarchy-alt"]) {
    await app.press(`id:step-${step}`);
    expect(await report(app, step)).toBe(`${step}: ok; Hide Sidebar`);
  }
});

test("the sidebar item says what it will do", async () => {
  const app = await open("./AppMenuHarness.tsx", MAC);
  expect(await report(app, "default")).toBe("default: ok; Hide Sidebar");
  await app.press("id:step-hide-sidebar");
  expect(await report(app, "hide-sidebar")).toBe("hide-sidebar: ok; Show Sidebar");
});
