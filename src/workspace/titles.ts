// What tabs and panes are called: a name a person gave, else the title the
// program set, else its directory, as Rex generates titles.

import { homedir } from "os";
import { paneInfo } from "../nex/client";
import type { Activity, PaneInfo, TabInfo } from "../nex/types";
import { layoutPanes } from "../nex/types";

let home: string | null = null;
function homeDir(): string {
  if (home == null) {
    try {
      home = homedir().replace(/\\/g, "/").replace(/\/+$/, "");
    } catch {
      home = "";
    }
  }
  return home;
}

export function shortPath(path: string): string {
  if (!path) return "";
  const norm = path.replace(/\\/g, "/").replace(/\/+$/, "");
  const home = homeDir();
  if (home && (norm === home || norm.startsWith(home + "/"))) return "~" + norm.slice(home.length);
  return norm;
}

export function baseName(path: string): string {
  const s = shortPath(path);
  if (s === "~" || s === "/") return s;
  const parts = s.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? s;
}

/** A program title that is only the shell's own executable path is not informative. */
function meaningful(p: PaneInfo): boolean {
  const t = p.title.trim();
  if (!t) return false;
  if (t === p.program) return false;
  if (/\\(pwsh|powershell|cmd)\.exe$/i.test(t) || /^(Windows PowerShell|Administrator: )/i.test(t)) return false;
  return true;
}

export function paneTitle(p: PaneInfo | undefined): string {
  if (!p) return "";
  if (p.name) return p.name;
  if (meaningful(p)) return p.title;
  const dir = baseName(p.cwd);
  return dir ? `${p.program} — ${dir}` : p.program;
}

/** A title in two parts, as Rex shows it: the name (a given one, the
 * program's own title, else the program) and, after it in a muted tone,
 * where it is ("zsh" "~/work/nex"). */
export interface TitleParts {
  main: string;
  detail: string;
}

export function paneTitleParts(p: PaneInfo | undefined): TitleParts {
  if (!p) return { main: "", detail: "" };
  if (p.name) return { main: p.name, detail: "" };
  if (meaningful(p)) {
    const t = p.title.trim();
    const hasPath = /[\\/~]/.test(t);
    return { main: t, detail: !hasPath && p.cwd ? shortPath(p.cwd) : "" };
  }
  return { main: p.program, detail: p.cwd ? shortPath(p.cwd) : "" };
}

export function tabTitleParts(tab: TabInfo): TitleParts {
  if (tab.name) return { main: tab.name, detail: "" };
  return paneTitleParts(paneInfo(tab.focused));
}

export function tabTitle(tab: TabInfo): string {
  if (tab.name) return tab.name;
  return paneTitle(paneInfo(tab.focused));
}

/** The most urgent activity among a tab's panes. */
export function tabActivity(tab: TabInfo): Activity {
  const order: Activity[] = ["Blocked", "Error", "Working", "Done", "Idle"];
  const acts = layoutPanes(tab.layout).map((id) => paneInfo(id)?.activity ?? "Idle");
  for (const a of order) if (acts.includes(a)) return a;
  return "Idle";
}

export function tabProgress(tab: TabInfo): number | null {
  for (const id of layoutPanes(tab.layout)) {
    const p = paneInfo(id)?.progress;
    if (p != null) return p;
  }
  return null;
}

export const activityTone = {
  Working: "status-working",
  Blocked: "status-blocked",
  Error: "status-error",
  Done: "status-done",
  Idle: "fg-muted",
} as const;

export function age(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
