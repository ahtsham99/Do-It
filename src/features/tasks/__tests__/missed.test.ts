import { describe, expect, it } from '@jest/globals';

import { missedWeek } from '@/features/nudges/missedWeek';
import { isClosed, isMissed, isOpen, nextOccurrence, occurrencesOn, overdue } from '@/features/tasks/logic';
import type { Task } from '@/store/types';

const task = (over: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Gym',
  date: '2026-12-14',
  repeat: 'none',
  reminder: null,
  completedDates: [],
  createdAt: 0,
  updatedAt: 0,
  ...over,
});

describe('missed plans', () => {
  it('a one-off marked missed is closed, not done, and never overdue', () => {
    const t = task({ time: '07:00', missedDates: ['2026-12-14'] });
    expect(isMissed(t, '2026-12-14')).toBe(true);
    expect(isClosed(t, '2026-12-14')).toBe(true);
    const [o] = occurrencesOn([t], '2026-12-14');
    expect(o).toMatchObject({ done: false, missed: true });
    expect(isOpen(o)).toBe(false);
    expect(overdue([t], '2026-12-16', '12:00')).toEqual([]);
  });

  it('a repeating plan is missed one day at a time', () => {
    const t = task({ repeat: 'daily', time: '07:00', missedDates: ['2026-12-15'] });
    expect(isMissed(t, '2026-12-15')).toBe(true);
    expect(isMissed(t, '2026-12-16')).toBe(false);
    expect(overdue([t], '2026-12-15', '12:00')).toEqual([]);
    expect(overdue([t], '2026-12-16', '12:00')).toHaveLength(1);
    expect(nextOccurrence(t, '2026-12-15')).toBe('2026-12-16');
  });

  it('ticking it after all wins over missed', () => {
    const t = task({ missedDates: ['2026-12-14'], completedDates: ['2026-12-14'] });
    expect(isMissed(t, '2026-12-14')).toBe(false);
    expect(occurrencesOn([t], '2026-12-14')[0]).toMatchObject({ done: true, missed: false });
  });

  it('open plans come before done and missed ones', () => {
    const a = task({ id: 'a', time: '07:00', missedDates: ['2026-12-14'] });
    const b = task({ id: 'b', time: '08:00' });
    expect(occurrencesOn([a, b], '2026-12-14').map((o) => o.task.id)).toEqual(['b', 'a']);
  });

  it('counts this week against last week', () => {
    const daily = task({ id: 'd', repeat: 'daily', date: '2026-12-01', missedDates: ['2026-12-03', '2026-12-05', '2026-12-12', '2026-12-17'] });
    const gone = task({ id: 'x', missedDates: ['2026-12-16'], date: '2026-12-16', deletedAt: 1 });
    const w = missedWeek([daily, gone], '2026-12-17');
    expect(w.thisWeek).toBe(2); // 12th and 17th (11th–17th)
    expect(w.lastWeek).toBe(1); // 5th (4th–10th)
    expect(w.items.map((o) => o.day)).toEqual(['2026-12-17', '2026-12-12']);
  });
});
