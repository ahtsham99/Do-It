import { describe, expect, it } from '@jest/globals';

import { byOrder, nextOrder, reorderedSlots } from '../order';
import { withOrder } from '../store';

const r = (id: string, order?: number) => ({ id, ...(order === undefined ? {} : { order }) });

describe('reordering habits and goals', () => {
  it('migration numbers existing items in the order they were shown, keeping every field', () => {
    const out = withOrder([{ id: 'a', name: 'Gym' }, { id: 'b', name: 'Eat clean' }] as { id: string; name: string; order?: number }[]);
    expect(out).toEqual([{ id: 'a', name: 'Gym', order: 0 }, { id: 'b', name: 'Eat clean', order: 1 }]);
  });

  it('sorts by order; items without one come after, in saved order', () => {
    expect(byOrder([r('x'), r('b', 1), r('a', 0), r('y')]).map((x) => x.id)).toEqual(['a', 'b', 'x', 'y']);
  });

  it('new items go last', () => {
    expect(nextOrder([r('a', 0), r('b', 4)])).toBe(5);
    expect(nextOrder([])).toBe(0);
  });

  it('moving one list (e.g. daily habits) leaves the others where they were', () => {
    // a, b daily; w weekly in between; c daily.
    const all = [r('a', 0), r('w', 1), r('b', 2), r('c', 3)];
    const moved = reorderedSlots(all, ['c', 'a', 'b']);
    const next = all.map((x) => ({ ...x, order: moved.get(x.id) ?? x.order }));
    expect(byOrder(next).map((x) => x.id)).toEqual(['c', 'w', 'a', 'b']);
    expect(moved.has('w')).toBe(false);
  });

  it('“Gym” dragged above “Eat clean” stays there', () => {
    const all = [r('eat', 0), r('gym', 1)];
    const moved = reorderedSlots(all, ['gym', 'eat']);
    expect(moved.get('gym')).toBe(0);
    expect(moved.get('eat')).toBe(1);
  });
});
