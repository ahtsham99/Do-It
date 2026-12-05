/** Ordering for lists the person can rearrange (habits, goals). */
type Ordered = { id: string; order?: number };

const pos = (r: Ordered) => (typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : Number.POSITIVE_INFINITY);

/** Smaller `order` first; records without one keep their saved order, after the rest. */
export function byOrder<T extends Ordered>(items: T[]): T[] {
  return items
    .map((r, i) => [r, i] as const)
    .sort((a, b) => {
      const d = pos(a[0]) - pos(b[0]);
      return d === 0 || Number.isNaN(d) ? a[1] - b[1] : d;
    })
    .map(([r]) => r);
}

/** The `order` for a new record: after everything else (deleted ones too, so undo can't collide). */
export function nextOrder(items: Ordered[]) {
  return Math.max(-1, ...items.map(pos).filter(Number.isFinite)) + 1;
}

/**
 * New `order` values after the person dragged items around. `ids` is part of
 * a list (e.g. only the daily habits) in its new order; those records swap
 * places among the slots they already had, so everything else stays put.
 * Returns id → new order, only for records that move.
 */
export function reorderedSlots(all: Ordered[], ids: string[]): Map<string, number> {
  const sorted = byOrder(all);
  const set = new Set(ids);
  // Records without a real order get one first, so every slot is a number.
  const slotOf = new Map<string, number>();
  let top = nextOrder(all);
  for (const r of sorted) slotOf.set(r.id, Number.isFinite(pos(r)) ? pos(r) : top++);
  const slots = sorted.filter((r) => set.has(r.id)).map((r) => slotOf.get(r.id)!);
  slots.sort((a, b) => a - b);
  const out = new Map<string, number>();
  ids.forEach((id, i) => {
    if (slots[i] !== undefined && pos(all.find((r) => r.id === id) ?? { id }) !== slots[i]) out.set(id, slots[i]);
  });
  return out;
}
