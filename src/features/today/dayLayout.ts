/**
 * Lays out a day's timed plans for the share card so no two blocks are ever drawn on top of each other.
 *
 * - Plans that really overlap in time sit side by side, each in its own lane.
 * - Every block gets at least `minHeight` points, so a 15 minute plan stays readable. When that needs more
 *   room than the time scale gives, the timeline stretches at that spot and everything below moves down.
 *   The hour labels follow the same stretched scale, so they still line up with the blocks.
 */

export type DaySlot = { start: number; duration?: number | null };
export type PlacedSlot = {
  top: number;
  height: number;
  lane: number;
  lanes: number;
};

/** A plan without a set length is drawn as 30 minutes, cut short where the next plan starts. */
const DEFAULT_LENGTH = 30;

export function layoutDay(
  slots: DaySlot[],
  opts: {
    from: number;
    to: number;
    track: number;
    minHeight: number;
    gap: number;
  },
): { placed: PlacedSlot[]; height: number; y: (minute: number) => number } {
  const { from, to, track, minHeight, gap } = opts;
  const order = slots
    .map((s, i) => i)
    .sort((a, b) => slots[a].start - slots[b].start);
  const starts = [...new Set(slots.map((s) => s.start))].sort((a, b) => a - b);

  const end = slots.map((s) => {
    if (s.duration && s.duration > 0) return s.start + s.duration;
    const next = starts.find((m) => m > s.start);
    return Math.max(
      s.start + 1,
      Math.min(s.start + DEFAULT_LENGTH, next ?? Infinity),
    );
  });

  // Lanes: walk the plans in time order, grouping ones that overlap; each group shares its width evenly.
  const lane = new Array<number>(slots.length).fill(0);
  const lanes = new Array<number>(slots.length).fill(1);
  let group: number[] = [];
  let laneEnds: number[] = [];
  let groupEnd = -Infinity;
  const closeGroup = () => {
    for (const i of group) lanes[i] = laneEnds.length;
    group = [];
    laneEnds = [];
  };
  for (const i of order) {
    if (slots[i].start >= groupEnd) {
      closeGroup();
      groupEnd = -Infinity;
    }
    let l = laneEnds.findIndex((e) => e <= slots[i].start);
    if (l === -1) l = laneEnds.push(0) - 1;
    laneEnds[l] = end[i];
    lane[i] = l;
    group.push(i);
    groupEnd = Math.max(groupEnd, end[i]);
  }
  closeGroup();

  // Vertical scale: proportional to time, stretched wherever a block needs more room than its minutes give.
  const keys = [
    ...new Set([from, to, ...slots.map((s) => s.start), ...end]),
  ].sort((a, b) => a - b);
  const perMinute = track / Math.max(1, to - from);
  const at = new Map<number, number>();
  at.set(keys[0], 0);
  for (let k = 1; k < keys.length; k++) {
    const t = keys[k];
    let v = at.get(keys[k - 1])! + (t - keys[k - 1]) * perMinute;
    slots.forEach((s, i) => {
      if (end[i] === t) v = Math.max(v, at.get(s.start)! + minHeight + gap);
    });
    at.set(t, v);
  }

  const y = (m: number) => {
    if (m <= keys[0]) return at.get(keys[0])! + (m - keys[0]) * perMinute;
    for (let k = 1; k < keys.length; k++) {
      if (m <= keys[k]) {
        const a = keys[k - 1];
        const b = keys[k];
        return at.get(a)! + ((m - a) / (b - a)) * (at.get(b)! - at.get(a)!);
      }
    }
    const last = keys[keys.length - 1];
    return at.get(last)! + (m - last) * perMinute;
  };

  const placed = slots.map((s, i) => {
    const top = at.get(s.start)!;
    return {
      top,
      height: Math.max(minHeight, at.get(end[i])! - top - gap),
      lane: lane[i],
      lanes: lanes[i],
    };
  });
  return { placed, height: at.get(keys[keys.length - 1])!, y };
}
