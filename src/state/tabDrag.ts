// A tab dragged in the sidebar or the tab bar, as Rex does it: the tab
// follows the pointer from where it was grabbed, the others (and in the
// sidebar the sessions' names) slide to leave it a gap, and let go it glides
// into that gap. NSH runs the drag; each bar says which gap is nearest.

import { computed, signal } from "nsh";
import * as A from "../nex/actions";
import { sessions } from "../nex/client";
import type { SessionInfo, TabInfo } from "../nex/types";
import { colorTransition, duration, motion } from "../ui/tokens";

/** A gap: the place a tab would have in `session`'s tabs. */
export interface TabPlace {
  session: number;
  index: number;
}

interface TabDrag {
  tab: number;
  /** The gap left for it; null: its own place (the pointer is elsewhere). */
  place: TabPlace | null;
  dropped: boolean;
}

const drag = signal<TabDrag | null>(null);

type Point = { x: number; y: number };

/** The tab off its bar, at a point of the window: under the pointer, then
 * gliding into its place. Drawn over everything (`LiftedTab`), as NSH's own
 * drag preview shows only what is right of and below the pointer. */
export const lifted = signal<{ tab: TabInfo; at: Point; gliding: boolean } | null>(null);

/** Which tab that is: unlike `lifted`, it doesn't change as the pointer moves. */
export const liftedTab = computed(() => lifted()?.tab.id ?? null);

/** Where in the pressed tab the pointer is, and the tab's size, the space
 * after its icon and its place in the bar. */
export const tabGrab = signal({ x: 0, y: 0, width: 240, gap: 8, home: { x: 0, y: 0 } });

/** The bars the tabs are in, the newest last: two while the sidebar and the
 * tab bar trade places, and either may be the one that stays. */
const bars: (() => any)[] = [];
/** Where the newest is. */
let barAt: Point | null = null;

/** Registers a bar of tabs. Returns its unregistering. */
export function registerTabsBar(ref: () => any): () => void {
  bars.push(ref);
  return () => void bars.splice(bars.indexOf(ref), 1);
}

const measureBar = () => bars[bars.length - 1]?.()?.measure?.();

/** Finds where the bar is: as a drag comes over it, or scrolls it. */
export function measureTabsBar(): void {
  void measureBar()?.then((m: any) => {
    if (m) barAt = { x: m.pagePosition.x, y: m.pagePosition.y };
  });
}

export function isDraggedTab(v: unknown): v is { tab: number } {
  return typeof (v as { tab?: unknown } | null)?.tab === "number";
}

/** Where `tab` is now. */
function placeOf(tab: number): TabPlace | null {
  for (const s of sessions()) {
    const index = s.tabs.findIndex((t) => t.id === tab);
    if (index >= 0) return { session: s.id, index };
  }
  return null;
}

const same = (a: TabPlace | null, b: TabPlace | null) => a?.session === b?.session && a?.index === b?.index;

/** How many places each tab, and each session as a whole, moves over while
 * `tab` is held over `to`: up into the place it left, down from its gap. */
export function shiftsFor(all: Pick<SessionInfo, "id" | "tabs">[], tab: number, to: TabPlace | null) {
  const tabs = new Map<number, number>();
  const groups = new Map<number, number>();
  const fromAt = all.findIndex((s) => s.tabs.some((t) => t.id === tab));
  const toAt = all.findIndex((s) => s.id === to?.session);
  if (!to || fromAt < 0 || toAt < 0) return { tabs, groups };
  const left = all[fromAt].tabs.findIndex((t) => t.id === tab);
  all.forEach((s, i) => {
    groups.set(s.id, (i > fromAt ? -1 : 0) + (i > toAt ? 1 : 0));
    s.tabs.filter((t) => t.id !== tab).forEach((t, index) => {
      tabs.set(t.id, (i === fromAt && index >= left ? -1 : 0) + (i === toAt && index >= to.index ? 1 : 0));
    });
  });
  return { tabs, groups };
}

const shifts = computed(() => shiftsFor(sessions(), drag()?.tab ?? -1, drag()?.place ?? null));

/** Whether the others have moved over for the dragged tab. */
export const gapOpen = computed(() => {
  const d = drag();
  return !!d?.place && !same(placeOf(d.tab), d.place);
});

/** Rows glide while a drag runs, and jump as the server's order replaces
 * their shifts: nothing is seen to move then. */
const gliding = computed(() => {
  const d = drag();
  return !!d && !(d.dropped && same(placeOf(d.tab), d.place));
});

function shiftStyle(axis: "X" | "Y", by: number) {
  return {
    ...colorTransition(),
    ...(gliding() ? { transitionProperty: "colors, transform", transitionDuration: duration(motion.popover) } : {}),
    transform: `translate${axis}(${by}px)`,
  } as const;
}

/** A tab's shift, `step` points a place, and unseen while it is off its bar. */
export function tabShiftStyle(tab: number, axis: "X" | "Y", step: number) {
  return { ...shiftStyle(axis, (shifts().tabs.get(tab) ?? 0) * step), ...(liftedTab() === tab ? { opacity: 0 } : {}) };
}

export function sessionShiftStyle(session: number, step: number) {
  return shiftStyle("Y", (shifts().groups.get(session) ?? 0) * step);
}

/** The tab grabbed last. NSH ends a drag once its source is freed, and a tab
 * dragged to another session has left its bar by then: this keeps it. */
let grabbed: any = null;

/** The pointer went down on a tab, or on a button in it: a drag holds it there. */
export function grabTab(e: { pageX: number; pageY: number }, el: any, gap: number): void {
  const { pageX, pageY } = e;
  grabbed = el;
  void Promise.all([measureBar(), grabbed?.measure?.()]).then(([b, m]: any[]) => {
    if (!b || !m) return;
    barAt = { x: b.pagePosition.x, y: b.pagePosition.y };
    const at = m.pagePosition;
    tabGrab.set({ x: pageX - at.x, y: pageY - at.y, width: m.bounds.size.width, gap, home: { x: at.x - barAt.x, y: at.y - barAt.y } });
  });
}

const tabOf = (id: number) => sessions().flatMap((s) => s.tabs).find((t) => t.id === id);

/** Draws the tab with the pointer at `p` of the window. */
function lift(id: number, p: Point): void {
  const tab = tabOf(id);
  if (tab) lifted.set({ tab, at: { x: p.x - tabGrab().x, y: p.y - tabGrab().y }, gliding: false });
}

/** The tab glides to `to`, a point of the window, and is its bar's again. */
function land(to: Point): void {
  const l = lifted();
  const ms = duration(motion.popover);
  if (!l || ms === 0) return void lifted.set(null);
  const landing = { ...l, at: to, gliding: true };
  lifted.set(landing);
  setTimeout(() => lifted() === landing && lifted.set(null), ms + 16);
}

/** The dragged tab is over its bar, the pointer at `p` of the bar. */
export function dragTabOver(tab: number, place: TabPlace | null, p: Point): void {
  if (barAt) lift(tab, { x: barAt.x + p.x, y: barAt.y + p.y });
  const d = drag();
  if (d?.tab !== tab || d.dropped || !same(d.place, place)) drag.set({ tab, place, dropped: false });
}

/** The dragged tab is off the tabs, the pointer at `p` of the window. */
export function dragTabAway(v: unknown, p: Point): void {
  if (isDraggedTab(v)) lift(v.tab, p);
}

/** The pointer left the tabs, or the drag was cancelled. */
export function dragTabLeave(): void {
  if (lifted() && !lifted()!.gliding) lifted.set(null);
  const d = drag();
  if (d && !d.dropped && d.place) drag.set({ ...d, place: null });
}

/** Let go off the tabs: it goes back where it was. */
export function dropTabAway(): void {
  const { home } = tabGrab();
  if (barAt) land({ x: barAt.x + home.x, y: barAt.y + home.y });
  else lifted.set(null);
}

/** The tab was let go over `place`, which is at `to` of its bar. */
export function dropTab(id: number, place: TabPlace, to: Point): void {
  const at = placeOf(id);
  if (!at || !barAt) {
    lifted.set(null);
    drag.set(null);
    return;
  }
  land({ x: barAt.x + to.x, y: barAt.y + to.y });
  const d: TabDrag = { tab: id, place, dropped: true };
  drag.set(d);
  const done = () => {
    if (drag() === d) drag.set(null);
  };
  if (same(at, place)) done();
  else void (at.session === place.session ? A.moveTab(id, place.index) : A.moveTabToSession(id, place.session, place.index)).then(done, done);
}
