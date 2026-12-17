// The server's model comes whole, as new objects, whenever anything in it
// changes (a pane's title, many times a second with some programs). What did
// not change is handed on as the objects it was before, so only the views of
// what did are made again.

/** `next`, with every part equal to the same part of `last` replaced by it;
 * `last` itself when all of it is equal. Plain data only. Items of a list
 * are matched by their `id` when they have one, else by their place. */
export function share<T>(last: unknown, next: T): T {
  if (Object.is(last, next)) return next;
  if (typeof last !== "object" || typeof next !== "object" || last === null || next === null) return next;
  if (Array.isArray(next)) {
    if (!Array.isArray(last)) return next;
    const byId = new Map<unknown, unknown>();
    for (const x of last) if (x?.id !== undefined) byId.set(x.id, x);
    const out = next.map((x, i) => share(x?.id !== undefined ? byId.get(x.id) : last[i], x));
    return (out.length === last.length && out.every((x, i) => x === last[i]) ? last : out) as T;
  }
  if (Array.isArray(last)) return next;
  const a = last as Record<string, unknown>;
  const b = next as Record<string, unknown>;
  const keys = Object.keys(b);
  const out: Record<string, unknown> = {};
  let same = Object.keys(a).length === keys.length;
  for (const k of keys) {
    out[k] = share(a[k], b[k]);
    if (!(k in a) || !Object.is(out[k], a[k])) same = false;
  }
  return (same ? last : out) as T;
}
