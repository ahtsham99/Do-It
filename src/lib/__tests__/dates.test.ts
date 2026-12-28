import { describe, expect, it } from '@jest/globals';

import { formatDay, isDayKey, isTimeKey } from '../dates';

describe('real days and times', () => {
  it('knows a day of the calendar from anything else', () => {
    for (const day of ['2026-12-26', '2024-02-29', '2000-02-29', '2026-04-30', '1000-01-01', '9999-12-31']) expect([day, isDayKey(day)]).toEqual([day, true]);
    const not = ['2026-02-29', '2026-02-30', '2100-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-01-00', '0026-01-01', '20266-01-01', '2026-1-1', '2026-01-01T00:00', ' 2026-01-01', '2026-01-01\n', 'zzz', '', 5, null, undefined, {}, ['2026-12-26']];
    for (const day of not) expect([day, isDayKey(day)]).toEqual([day, false]);
  });

  it('knows a time of day from anything else', () => {
    for (const time of ['00:00', '09:05', '19:30', '23:59']) expect([time, isTimeKey(time)]).toEqual([time, true]);
    for (const time of ['24:00', '99:00', '15:75', '7:00', '07:00:00', '07:00\n', 'noon', '', 7, null, undefined, ['07:00']]) expect([time, isTimeKey(time)]).toEqual([time, false]);
  });
});

describe('a day in words', () => {
  it('short, long, or only the day and month', () => {
    expect(formatDay('2031-03-03', { relative: false })).toBe('Mon 3 Mar 2031');
    expect(formatDay('2031-03-03', { relative: false, long: true })).toBe('Monday, 3 March 2031');
    expect(formatDay('2031-03-03', { relative: false, bare: true })).toBe('3 Mar');
  });
});
