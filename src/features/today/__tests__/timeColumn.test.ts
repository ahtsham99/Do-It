import { afterEach, describe, expect, it } from '@jest/globals';

import { formatTime, range, weekdayLetter } from '@/lib/dates';
import { applyLanguage, resolveVariant } from '@/lib/i18n';

import { TIME_W, timeWidth } from '../timeColumn';

afterEach(() => void applyLanguage(resolveVariant('en-GB'), false));

describe('timeWidth', () => {
  it('stays the same for English and the 24-hour clock', () => {
    expect(timeWidth([])).toBe(TIME_W);
    expect(timeWidth(['10:30am', '12:44pm', '9pm'])).toBe(TIME_W);
    expect(timeWidth(['06:45', '22:30'])).toBe(TIME_W);
  });

  // Widths measured in a browser: Inter, 13 points, semibold.
  it.each([
    ['10:30 AM', 59.8],
    ['午後10:30', 61.1],
    ['오전 10:30', 64.3],
    ['10:30 a.m.', 65.8],
    ['Jederzeit', 59],
  ])('makes room for %s', (label, wide) => {
    expect(timeWidth([label])).toBeGreaterThanOrEqual(Math.round(wide));
  });

  it('never takes over the row', () => {
    expect(timeWidth(['En cualquier momento del día'])).toBeLessThanOrEqual(76);
  });
});

describe('weekdayLetter', () => {
  // The first letter of the name is the same every day in these two.
  it.each(['ar', 'zh-Hans'])('tells the days apart in %s', (lang) => {
    applyLanguage(resolveVariant(lang), false);
    expect(new Set(range('2026-12-14', 7).map(weekdayLetter)).size).toBe(7);
  });

  it('is one capital in English', () => {
    expect(range('2026-12-14', 7).map(weekdayLetter).join('')).toBe('MTWTFSS');
    expect(formatTime('09:30')).toBe('9:30am');
  });
});
