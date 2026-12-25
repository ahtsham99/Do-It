import { describe, expect, it } from '@jest/globals';

import type { Habit } from '@/store/types';

import { bestHabitStreak, habitStreak, isDueToday, streakText, weekCount } from '../logic';

const habit = (over: Partial<Habit>): Habit => ({
  id: 'h1',
  createdAt: 0,
  updatedAt: 0,
  name: 'Read',
  icon: '📖',
  color: '#000',
  frequency: 'daily',
  timesPerWeek: 1,
  history: [],
  ...over,
});

// 2026-11-29 is a Sunday; weeks start on Monday.
const TODAY = '2026-11-29';

describe('daily habits', () => {
  it('counts consecutive days ending today', () => {
    expect(habitStreak(habit({ history: ['2026-11-27', '2026-11-28', '2026-11-29'] }), TODAY)).toBe(3);
  });
  it("doesn't break the streak before today is ticked", () => {
    expect(habitStreak(habit({ history: ['2026-11-27', '2026-11-28'] }), TODAY)).toBe(2);
  });
  it('resets after a missed day', () => {
    expect(habitStreak(habit({ history: ['2026-11-26', '2026-11-27'] }), TODAY)).toBe(0);
  });
  it('finds the best run', () => {
    expect(bestHabitStreak(habit({ history: ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11'] }))).toBe(3);
  });
  it('only says "in a row" once there is more than one', () => {
    expect(streakText(habit({}), 1)).toBe('1 day streak');
    expect(streakText(habit({}), 24)).toBe('24 days in a row');
    expect(streakText(habit({ frequency: 'weekly' }), 1)).toBe('1 week streak');
  });
  it('is due until ticked', () => {
    expect(isDueToday(habit({}), TODAY)).toBe(true);
    expect(isDueToday(habit({ history: [TODAY] }), TODAY)).toBe(false);
  });
});

describe('weekly habits', () => {
  const weekly = (history: string[]) => habit({ frequency: 'weekly', timesPerWeek: 2, history });
  it('counts check-ins in the current week', () => {
    expect(weekCount(weekly(['2026-11-23', '2026-11-29', '2026-11-22']), TODAY)).toBe(2);
  });
  it('counts weeks that hit the target, and an unfinished week does not break it', () => {
    // Last week (16–22 Nov) and the one before (9–15 Nov) both hit 2; this week has 1 so far.
    const h = weekly(['2026-11-10', '2026-11-12', '2026-11-17', '2026-11-20', '2026-11-24']);
    expect(habitStreak(h, TODAY)).toBe(2);
    expect(bestHabitStreak(h)).toBe(2);
  });
  it('is no longer due once the weekly target is met', () => {
    expect(isDueToday(weekly(['2026-11-24', '2026-11-25']), TODAY)).toBe(false);
  });
});
