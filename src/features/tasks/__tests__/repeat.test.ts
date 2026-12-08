import { describe, expect, it } from '@jest/globals';

import { isDone, occursOn, repeatFromDays, repeatSummary, repeatWeekdays } from '../logic';
import type { Task } from '@/store/types';

const task = (p: Partial<Task>): Task => ({
  id: 't', createdAt: 0, updatedAt: 0, title: 'Gym', date: '2026-12-07', reminder: null, repeat: 'none', completedDates: [], ...p,
});

describe('repeat on chosen days', () => {
  // 2026-12-07 is a Monday.
  const gym = task({ repeat: 'days', repeatDays: [1, 3] });

  it('shows only on the chosen weekdays, from the start date', () => {
    expect(occursOn(gym, '2026-12-07')).toBe(true); // Mon
    expect(occursOn(gym, '2026-12-08')).toBe(false); // Tue
    expect(occursOn(gym, '2026-12-09')).toBe(true); // Wed
    expect(occursOn(gym, '2026-12-14')).toBe(true); // next Mon
    expect(occursOn(gym, '2026-11-30')).toBe(false); // before it starts
  });

  it('tracks completion per day', () => {
    const t = { ...gym, completedDates: ['2026-12-07'] };
    expect(isDone(t, '2026-12-07')).toBe(true);
    expect(isDone(t, '2026-12-09')).toBe(false);
  });

  it('respects skipped days', () => {
    expect(occursOn({ ...gym, skippedDates: ['2026-12-09'] }, '2026-12-09')).toBe(false);
  });

  it('stores common picks the simple way', () => {
    expect(repeatFromDays([])).toEqual({ repeat: 'none' });
    expect(repeatFromDays([0, 1, 2, 3, 4, 5, 6])).toEqual({ repeat: 'daily' });
    expect(repeatFromDays([5, 1, 2, 3, 4])).toEqual({ repeat: 'weekdays' });
    expect(repeatFromDays([3, 1, 3])).toEqual({ repeat: 'days', repeatDays: [1, 3] });
  });

  it('reads older repeats back as weekdays', () => {
    expect(repeatWeekdays(task({ repeat: 'weekly' }))).toEqual([1]);
    expect(repeatWeekdays(task({ repeat: 'weekdays' }))).toEqual([1, 2, 3, 4, 5]);
    expect(repeatWeekdays(task({ repeat: 'monthly' }))).toBeNull();
  });

  it('summarises the pick', () => {
    expect(repeatSummary(task({}))).toBe('Never');
    expect(repeatSummary(task({ repeat: 'daily' }))).toBe('Every day');
    expect(repeatSummary(task({ repeat: 'days', repeatDays: [0, 6] }))).toBe('Weekends');
    expect(repeatSummary(task({ repeat: 'days', repeatDays: [0, 1, 3] }))).toBe('Mon, Wed, Sun');
    expect(repeatSummary(task({ repeat: 'days', repeatDays: [0, 1, 3] }), 0)).toBe('Sun, Mon, Wed');
  });
});
