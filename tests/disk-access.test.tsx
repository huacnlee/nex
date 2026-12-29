// Full Disk Access (src/state/diskAccess.ts): on macOS, a Nex without it asks
// for it at launch, until it is given or the person says not to ask again.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/disk-access.test.tsx

import { expect, open, test } from "nsh/test";

// `probe` stands in for TCC's folder, which the server lists to tell whether
// it has the access: "/" can be listed, a missing folder can't.
async function start(opts: { platform: "macos" | "windows"; granted: boolean | null; probe?: string; ask?: boolean; style?: "classic" | "glass" }) {
  const app = await open("../App.tsx", {
    platform: opts.platform,
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, askFullDiskAccess: opts.ask ?? true, ...(opts.style ? { interfaceStyle: opts.style } : {}) }) },
    modules: {
      "nex-native": { "Nex.fullDiskAccess": opts.granted, "Nex.fullDiskAccessProbe": opts.probe ?? "/" },
      // An installed Nex: only that asks.
      "nsh/updater": { shellInfo: { version: "9.9.9", build: 1 }, checkForUpdate: () => null },
    },
  });
  await app.waitFor("id:toolbar-palette", { timeout: 20000 });
  return app;
}

const asks = (app: Awaited<ReturnType<typeof start>>) => app.shows("id:disk-access");
const saved = (app: Awaited<ReturnType<typeof start>>) => JSON.parse(app.storage()["nex.settings.v1"] ?? "{}");

type LayoutNodes = ReturnType<Awaited<ReturnType<typeof start>>["layoutTree"]>;

/** Where the text in the view with `testID` was laid out. */
function labelFrame(nodes: LayoutNodes, testID: string, inside = false): LayoutNodes[number]["frame"] | null {
  for (const node of nodes) {
    const within = inside || node.testID === testID;
    if (within && node.type === "text") return node.frame;
    const frame = labelFrame(node.children, testID, within);
    if (frame) return frame;
  }
  return null;
}

test("without the access, launch asks for it and opens its System Settings page", async () => {
  const app = await start({ platform: "macos", granted: false });
  await app.waitFor("id:disk-access", { timeout: 10000 });
  await app.press("id:disk-access-open");
  await app.waitUntil(() => !asks(app));
  expect(app.openedUrls()).toEqual(["x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles"]);
});

test("Don't Ask Again turns the question off", async () => {
  const app = await start({ platform: "macos", granted: false });
  await app.waitFor("id:disk-access", { timeout: 10000 });
  await app.press("id:disk-access-never");
  await app.waitUntil(() => saved(app).askFullDiskAccess === false, { timeout: 5000 });
  expect(asks(app)).toBe(false);
});

test("with the access but a server without it, launch offers to restart the server", async () => {
  const app = await start({ platform: "macos", granted: true, probe: "/no/such/folder" });
  await app.waitFor("id:disk-access-restart", { timeout: 10000 });
  await app.press("id:disk-access-later");
  await app.waitUntil(() => !asks(app));
  expect(saved(app).askFullDiskAccess).not.toBe(false);
});

test("it does not ask when told not to, when given, or off macOS", async () => {
  for (const opts of [
    { platform: "macos", granted: false, ask: false },
    { platform: "macos", granted: true },
    { platform: "windows", granted: null },
  ] as const) {
    const app = await start(opts);
    await app.wait(500);
    expect(asks(app)).toBe(false);
  }
});

test("every button of the question holds its label, inside the dialog", async () => {
  for (const style of ["classic", "glass"] as const) {
    for (const [granted, probe, action] of [
      [false, "/", "disk-access-open"],
      [true, "/no/such/folder", "disk-access-restart"],
    ] as const) {
      const app = await start({ platform: "macos", granted, probe, style });
      await app.waitFor(`id:${action}`, { timeout: 10000 });
      const dialog = app.layout("id:disk-access")!;
      for (const id of ["disk-access-never", action, "disk-access-later"]) {
        const button = app.layout(`id:${id}`)!;
        const label = labelFrame(app.layoutTree(), id)!;
        expect(label.x).toBeGreaterThanOrEqual(button.x);
        expect(label.x + label.width).toBeLessThanOrEqual(button.x + button.width);
        expect(button.x).toBeGreaterThanOrEqual(dialog.x);
        expect(button.x + button.width).toBeLessThanOrEqual(dialog.x + dialog.width);
      }
    }
  }
});
