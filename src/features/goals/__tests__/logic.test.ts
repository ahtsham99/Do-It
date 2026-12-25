import { afterEach, describe, expect, it } from '@jest/globals';

import { applyLanguage, resolveVariant } from '@/lib/i18n';
import type { Goal } from '@/store/types';

import { goalStatus, isOverdue } from '../logic';

const goal = (g: Partial<Goal>): Goal => ({ id: 'g', createdAt: 0, updatedAt: 0, title: 'Goal', icon: '🎯', color: '#2F4F40', kind: 'steps', steps: [], ...g });
/** Numbers follow the region; the words stay English, as tests don't load the language files. */
const setRegion = (id: string) => {
  applyLanguage(resolveVariant(id), false);
};
afterEach(() => setRegion('en-GB'));

describe('goalStatus', () => {
  const save = goal({ kind: 'number', current: 450, target: 1200, unit: '£' });

  it('puts the money sign in front of each number', () => {
    expect(goalStatus(save)).toBe('£450 of £1,200');
    expect(goalStatus({ ...save, unit: 'S$' })).toBe('S$450 of S$1,200');
    setRegion('es-MX');
    expect(goalStatus({ ...save, unit: '$' })).toBe('$450 of $1,200');
  });

  it('puts it after the numbers where that is how money is written', () => {
    setRegion('de-DE');
    expect(goalStatus({ ...save, unit: '€' })).toBe('450 of 1.200 €');
  });

  it('keeps the sign beside its number in right-to-left text', () => {
    setRegion('ur');
    expect(goalStatus(save)).toBe('\u2066£450\u2069 of \u2066£1,200\u2069');
  });

  it('puts any other unit after the numbers, once', () => {
    expect(goalStatus(goal({ kind: 'number', current: 7, target: 12, unit: 'books' }))).toBe('7 of 12 books');
    expect(goalStatus(goal({ kind: 'number', current: 2.5, target: 5, unit: ' km ' }))).toBe('2.5 of 5 km');
    expect(goalStatus(goal({ kind: 'number', target: 10 }))).toBe('0 of 10');
  });
});

describe('isOverdue', () => {
  const g = goal({ targetDate: '2026-12-17' });

  it('starts the day after the target date', () => {
    expect(isOverdue(g, '2026-12-17')).toBe(false);
    expect(isOverdue(g, '2026-12-18')).toBe(true);
  });

  it('never counts a goal that is achieved or has no date', () => {
    expect(isOverdue({ ...g, completedAt: 1 }, '2026-12-18')).toBe(false);
    expect(isOverdue({ ...g, targetDate: null }, '2026-12-18')).toBe(false);
  });
});
