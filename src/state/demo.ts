// Demo mode, for recording Nex: started with NEX_DEMO naming the scene
// player (scripts/demo.sh, scripts/demo.ps1), on a server of its own (a
// throwaway NEX_HOME), Nex lays out three sessions of scripted work in
// place of the server's first one, around Aurora, an app built with NSH
// (https://nsh.dev, which Nex is built with too): an agent building it beside
// it hot reloading on Windows and iOS, packaging for six platforms, git and
// a tab on NSH itself; an agent waiting for a permission beside an API
// server; a deploy beside a system monitor. The scenes (crates/nex-demo)
// report their activity, so the sidebar shows working, blocked and done.

import { effect, untracked } from "nsh";
import { Nex } from "nex-native";
import { currentSessionId, modelReceived, sessions, status } from "../nex/client";

/** The scene player's path in demo mode, else null. */
export const demoPlayer: string | null = (() => {
  try {
    return Nex.demo() ?? null;
  } catch {
    return null;
  }
})();

export const demoMode = demoPlayer != null;

type Dir = "Right" | "Down" | "Left" | "Up";

async function req<T = any>(r: Record<string, unknown>): Promise<T> {
  return (await Nex.request(r)) as T;
}

const scene = (...args: string[]) => [demoPlayer!, ...args];

/** A session whose first tab runs `first`: its ids. */
async function session(name: string, first: string[]) {
  const r = await req<{ Session: [number, number, number] }>({ CreateSession: { name, cwd: null, command: first } });
  const [id, tab, pane] = r.Session;
  return { id, tab, pane };
}

/** A tab of `session` running `command`, after the others. */
async function tab(sessionId: number, command: string[], name: string) {
  const r = await req<{ Tab: [number, number] }>({ NewTab: { session: sessionId, cwd: null, after: null, command } });
  const [id, pane] = r.Tab;
  await req({ RenameTab: { tab: id, name } });
  return { id, pane };
}

/** Runs `command` in a pane docked on `dir`'s side of `target` (in `tabId`):
 * started in a tab of its own, then moved beside it. */
async function dock(sessionId: number, tabId: number, target: number, dir: Dir, command: string[]) {
  const t = await tab(sessionId, command, "");
  await req({ MovePaneToTab: { pane: t.pane, tab: tabId } });
  await req({ DockPane: { pane: t.pane, target, direction: dir } });
  return t.pane;
}

async function build(): Promise<void> {
  const before = sessions().map((s) => s.id);

  // aurora, an NSH app: an agent building it beside it running on Windows
  // and on an iPhone simulator; packaging for six platforms; git; NSH itself.
  const aurora = await session("aurora", scene("agent"));
  await req({ RenameTab: { tab: aurora.tab, name: "agent" } });
  const desktop = await dock(aurora.id, aurora.tab, aurora.pane, "Right", scene("dev"));
  await dock(aurora.id, aurora.tab, desktop, "Down", scene("dev", "--ios"));
  await req({ SetShares: { tab: aurora.tab, path: [], shares: [0.56, 0.44] } }).catch(() => {});
  await tab(aurora.id, scene("build"), "package");
  await tab(aurora.id, scene("git"), "git");
  await tab(aurora.id, scene("nsh"), "nsh");

  // atlas-api: an agent waiting for a permission, beside its server.
  const atlas = await session("atlas-api", scene("agent", "--ask"));
  await req({ RenameTab: { tab: atlas.tab, name: "migration" } });
  await dock(atlas.id, atlas.tab, atlas.pane, "Right", scene("logs"));

  // infra: a deploy beside the machine's monitor.
  const infra = await session("infra", scene("deploy"));
  await req({ RenameTab: { tab: infra.tab, name: "deploy" } });
  await dock(infra.id, infra.tab, infra.pane, "Right", scene("top"));

  // The server's own first session goes; aurora's agent is what shows.
  for (const id of before) await req({ CloseSession: { session: id } }).catch(() => {});
  await req({ SelectTab: { tab: aurora.tab } });
  await req({ FocusPane: { pane: aurora.pane } });
  currentSessionId.set(aurora.id);
}

/** Lays the demo out once connected (demo mode only). */
export function startDemo(): void {
  if (!demoMode) return;
  let done = false;
  effect(() => {
    const ready = status().state === "connected" && modelReceived();
    if (!ready || done) return;
    done = true;
    untracked(() => {
      void build().catch((e) => console.error("demo:", e));
    });
  });
}
