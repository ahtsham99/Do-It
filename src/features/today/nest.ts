/**
 * Groups a day's timed plans so a plan that happens inside a longer one
 * (a break during work) sits inside that plan's card instead of below it.
 *
 * A plan nests under the latest top-level plan that has a length when it
 * starts during it (at or after its start, before its end) and ends by its end (a plan with no
 * length counts as a moment). Only one level deep: a nested plan never gets
 * children of its own. Times are "HH:mm", so they compare as strings.
 */

export type Timed = { time: string; duration?: number | null };

export type Nested<T> = { item: T; children: T[] };

function toMin(t: string) {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

/** End minute, capped at 23:59 like the rest of the app (no overnight plans). */
export function endMin(x: Timed) {
  return Math.min(23 * 60 + 59, toMin(x.time) + (x.duration ?? 0));
}

/** Started and not over yet. Only a plan with a length can be under way. */
export function isRunning(x: Timed, now: string) {
  return !!x.duration && x.time <= now && toMin(now) < endMin(x);
}

/** Its time has gone by: the end of a plan with a length, the start of any other. */
export function isOver(x: Timed, now: string) {
  return x.duration ? endMin(x) <= toMin(now) : x.time < now;
}

/** Minutes from `now` until a time of day (0 once it has passed). */
export function minutesTo(end: number, now: string) {
  return Math.max(0, end - toMin(now));
}

export function nestTimed<T>(list: T[], get: (x: T) => Timed): Nested<T>[] {
  const sorted = [...list].sort((a, b) => {
    const A = get(a);
    const B = get(b);
    return A.time === B.time ? (B.duration ?? 0) - (A.duration ?? 0) : A.time < B.time ? -1 : 1;
  });
  const out: Nested<T>[] = [];
  let parent: Nested<T> | null = null;
  for (const item of sorted) {
    const t = get(item);
    if (parent) {
      const p = get(parent.item);
      const inside = toMin(t.time) >= toMin(p.time) && toMin(t.time) < endMin(p) && endMin(t) <= endMin(p) && (t.duration ?? 0) < (p.duration ?? 0);
      if (inside) {
        parent.children.push(item);
        continue;
      }
    }
    const node: Nested<T> = { item, children: [] };
    out.push(node);
    // Only a plan with a length can hold others.
    if (t.duration) parent = node;
    else if (parent && toMin(t.time) >= endMin(get(parent.item))) parent = null;
  }
  return out;
}

/**
 * Free minutes before each top-level plan: from the latest end of everything
 * above it (so time inside a long plan never counts as free) to its start.
 */
export function freeBefore<T>(nodes: Nested<T>[], get: (x: T) => Timed): number[] {
  let latest: number | null = null;
  return nodes.map((n) => {
    const t = get(n.item);
    const free = latest == null ? 0 : Math.max(0, toMin(t.time) - latest);
    latest = Math.max(latest ?? 0, endMin(t), ...n.children.map((c) => endMin(get(c))));
    return free;
  });
}
