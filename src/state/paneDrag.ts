// A pane dragged out of the pane area onto the tab bar: over a tab, it moves
// into that tab; over the bar's free space, it becomes a tab of its own.
//
// The tabs (the toolbar's pills, the sidebar's rows) and the bars register
// here; a drag measures them once as it starts (they don't move meanwhile)
// and hit-tests the pointer against them. The window forwards its mouse
// moves and releases while a pane is dragged, since past the pane area's
// edge only the window still hears them.

import { signal } from "nsh";

type Rect = { x: number; y: number; w: number; h: number };
type Target = { tab: number | null; ref: () => any };

const targets = new Map<string, Target>();
type Measured = { key: string; tab: number | null; r: Rect };
let measured: Measured[] = [];

/** The target the dragged pane is over (a tab's key, or a bar's): lit. */
export const tabDropKey = signal<string | null>(null);

/** Registers a drop target: `tab` a tab's id, or null for "a new tab".
 * Returns its unregistering. */
export function registerTabTarget(key: string, tab: number | null, ref: () => any): () => void {
  const target = { tab, ref };
  targets.set(key, target);
  // A tab moved to another session has its new row before the old one goes.
  return () => {
    if (targets.get(key) === target) targets.delete(key);
  };
}

/** Measures every target, in page points (as a drag starts). */
export async function measureTabTargets(): Promise<void> {
  const all = await Promise.all(
    [...targets].map(async ([key, t]) => {
      const m = await t.ref()?.measure?.();
      return m ? { key, tab: t.tab, r: { x: m.pagePosition.x, y: m.pagePosition.y, w: m.bounds.size.width, h: m.bounds.size.height } } : null;
    }),
  );
  measured = all.flatMap((x) => (x ? [x] : []));
}

/** The target under `at` (page points): a tab before the bar around it. */
export function tabTargetAt(at: { x: number; y: number }): { key: string; tab: number | null } | null {
  const hits = measured.filter(({ r }) => at.x >= r.x && at.x < r.x + r.w && at.y >= r.y && at.y < r.y + r.h);
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.r.w * a.r.h - b.r.w * b.r.h);
  return { key: hits[0].key, tab: hits[0].tab };
}

let onMove: ((at: { x: number; y: number }) => void) | null = null;
let onEnd: (() => void) | null = null;

/** The pane area's drag handlers, which the window forwards to. */
export function setPaneDragHandlers(move: (at: { x: number; y: number }) => void, end: () => void): () => void {
  onMove = move;
  onEnd = end;
  return () => {
    if (onMove === move) onMove = null;
    if (onEnd === end) onEnd = null;
  };
}

/** The window's mouse moved (forwarded while a pane may be dragged). */
export function paneDragMove(e: any): void {
  const p = e?.pagePosition;
  if (p && onMove) onMove(p);
}

/** The window's button was let go. */
export function paneDragEnd(): void {
  onEnd?.();
}
