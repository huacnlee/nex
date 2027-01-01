// What of the server's model stays the same object when a new one comes.

import { expect, test } from "nsh/test";
import { share } from "../src/nex/share";

const model = () => ({
  panes: [
    { id: 1, title: "zsh", size: { cols: 80 } },
    { id: 2, title: "vim", size: { cols: 80 } },
  ],
  sessions: [{ id: 7, tabs: [{ id: 3, layout: { Pane: 1 } as unknown }] }],
});

test("an equal model is the same object", () => {
  const last = model();
  expect(share(last, model()) === last).toBe(true);
});

test("a title changes its pane alone", () => {
  const last = model();
  const next = model();
  next.panes[1].title = "top";
  const out = share(last, next);
  expect(out).toEqual(next);
  expect(out.sessions === last.sessions).toBe(true);
  expect(out.panes[0] === last.panes[0]).toBe(true);
  expect(out.panes[1] === last.panes[1]).toBe(false);
  const size = (m: any) => m.panes[1].size;
  expect(size(out) === size(last)).toBe(true);
});

test("items are followed by their id", () => {
  const last = model();
  const next = model();
  next.panes.shift();
  const out = share(last, next);
  expect(out).toEqual(next);
  expect(out.panes[0] === last.panes[1]).toBe(true);
});

test("keys that come, go or change kind", () => {
  const same = (a: unknown, b: unknown) => {
    const out = share(a, b);
    expect(out).toEqual(b);
    expect(Object.is(out, a)).toBe(false);
  };
  same({ a: 1 }, { a: 1, b: undefined });
  same({ a: 1, b: undefined }, { a: 1 });
  same({ a: 1, b: undefined }, { a: 1, c: undefined });
  same({ a: { Pane: 1 } }, { a: [1] });
  same({ a: [1] }, { a: { Pane: 1 } });
  same({ a: null }, { a: {} });
  same([1, 2], [1]);
});
