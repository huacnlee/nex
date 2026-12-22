// How far the tabs and the sessions move over for a dragged tab.
//
//   nsh test tests/tab-shift.test.ts

import { expect, test } from "nsh/test";
import { shiftsFor } from "../src/state/tabDrag";

const all = [
  { id: 1, tabs: [{ id: 10 }, { id: 11 }, { id: 12 }] },
  { id: 2, tabs: [{ id: 20 }, { id: 21 }] },
  { id: 3, tabs: [{ id: 30 }] },
] as any[];

function shifted(tab: number, session: number, index: number) {
  const { tabs, groups } = shiftsFor(all, tab, { session, index });
  const moved = (m: Map<number, number>) => [...m].filter(([, by]) => by !== 0).map(([id, by]) => `${id}:${by}`).join(" ");
  return { tabs: moved(tabs), groups: moved(groups) };
}

test("in its session, only the tabs it passes move over", () => {
  expect(shifted(10, 1, 0)).toEqual({ tabs: "", groups: "" });
  expect(shifted(10, 1, 1)).toEqual({ tabs: "11:-1", groups: "" });
  expect(shifted(10, 1, 2)).toEqual({ tabs: "11:-1 12:-1", groups: "" });
  expect(shifted(12, 1, 1)).toEqual({ tabs: "11:1", groups: "" });
});

test("into a later session, the sessions between move up", () => {
  expect(shifted(11, 2, 0)).toEqual({ tabs: "12:-1 20:1 21:1", groups: "2:-1" });
  expect(shifted(11, 2, 2)).toEqual({ tabs: "12:-1", groups: "2:-1" });
  expect(shifted(11, 3, 1)).toEqual({ tabs: "12:-1", groups: "2:-1 3:-1" });
});

test("into an earlier session, the sessions between move down", () => {
  expect(shifted(30, 1, 1)).toEqual({ tabs: "11:1 12:1", groups: "2:1 3:1" });
  expect(shifted(20, 1, 3)).toEqual({ tabs: "21:-1", groups: "2:1" });
});

test("off the tabs, or once they are gone, nothing moves", () => {
  expect(shiftsFor(all, 10, null).tabs.size).toBe(0);
  expect(shiftsFor(all, 99, { session: 1, index: 0 }).tabs.size).toBe(0);
  expect(shiftsFor(all, 10, { session: 99, index: 0 }).groups.size).toBe(0);
});
