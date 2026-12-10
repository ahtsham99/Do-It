import { describe, expect, it } from '@jest/globals';

import { addDays } from '@/lib/dates';

import { longestStreak, streakInfo } from '../stats';

const T = '2026-01-10';
const back = (...n: number[]) => n.map((k) => addDays(T, -k));

describe('streak (premium, with the spare day)', () => {
  it('counts a run ending today, or yesterday before today is done', () => {
    expect(streakInfo(back(0, 1, 2), T, true)).toEqual({ streak: 3, paused: false });
    expect(streakInfo(back(1, 2), T, true)).toEqual({ streak: 2, paused: false });
  });

  it('pauses after one missed day instead of ending', () => {
    expect(streakInfo(back(2, 3, 4), T, true)).toEqual({ streak: 3, paused: true });
  });

  it('carries on after a missed day once you come back (missed day not counted)', () => {
    expect(streakInfo(back(0, 2, 3), T, true)).toEqual({ streak: 3, paused: false });
  });

  it('ends after two missed days in a row', () => {
    expect(streakInfo(back(3, 4, 5), T, true)).toEqual({ streak: 0, paused: false });
    expect(streakInfo(back(0, 3, 4), T, true)).toEqual({ streak: 1, paused: false });
  });

  it('allows the grace day at most once a week', () => {
    // Missed day 1 and day 3: the second gap is too soon, so the run stops there.
    expect(streakInfo(back(0, 2, 4, 5), T, true)).toEqual({ streak: 2, paused: false });
    // Gaps a week apart both bridge.
    expect(streakInfo(back(0, 2, 3, 4, 5, 6, 7, 8, 10), T, true).streak).toBe(9);
    // Paused today, but a grace was used 3 days ago: ends.
    expect(streakInfo(back(2, 4, 5), T, true)).toEqual({ streak: 1, paused: true });
  });

  it('finds the longest run with the same rule', () => {
    expect(longestStreak(back(10, 9, 7, 6, 2, 1, 0), true)).toBe(4);
    expect(longestStreak(back(8, 6, 4), true)).toBe(2);
    expect(longestStreak([])).toBe(0);
  });
});

describe('streak (free, no spare day)', () => {
  it('ends after one missed day', () => {
    expect(streakInfo(back(2, 3, 4), T)).toEqual({ streak: 0, paused: false });
    expect(streakInfo(back(0, 2, 3), T)).toEqual({ streak: 1, paused: false });
    expect(streakInfo(back(1, 2), T)).toEqual({ streak: 2, paused: false });
    expect(longestStreak(back(10, 9, 7, 6, 2, 1, 0))).toBe(3);
  });
});
