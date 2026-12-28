import { describe, expect, it } from '@jest/globals';

import type { Task } from '@/store/types';

import { dueSince } from '../due';

const DAY = '2026-12-28';
/** A moment on `day`, by the clock. */
const at = (time: string, day = DAY) => new Date(`${day}T${time}:00`).getTime();
const plan = (over: Partial<Task> = {}): Task => ({ id: 'p', createdAt: 0, updatedAt: 0, title: 'Clear inbox to zero', date: DAY, time: '09:00', reminder: 0, repeat: 'daily', completedDates: [], ...over });

describe('is a plan due now, and since when?', () => {
  it('from its reminder on, until it’s ticked or missed', () => {
    expect(dueSince(plan(), DAY, at('08:59'))).toBeNull();
    expect(dueSince(plan(), DAY, at('09:00'))).toBe(at('09:00'));
    expect(dueSince(plan(), DAY, at('21:00'))).toBe(at('09:00'));
    expect(dueSince(plan({ reminder: 30 }), DAY, at('08:40'))).toBe(at('08:30'));
    expect(dueSince(plan({ completedDates: [DAY] }), DAY, at('10:00'))).toBeNull();
    expect(dueSince(plan({ missedDates: [DAY] }), DAY, at('10:00'))).toBeNull();
  });

  it('never without a reminder, and not when its time had gone by before it was added', () => {
    expect(dueSince(plan({ reminder: null }), DAY, at('10:00'))).toBeNull();
    expect(dueSince(plan({ createdAt: at('19:00') }), DAY, at('19:01'))).toBeNull();
  });

  it('after "Later", from the end of the snooze', () => {
    const later = plan({ reminder: null, snoozedUntil: at('10:15') });
    expect(dueSince(later, DAY, at('10:14'))).toBeNull();
    expect(dueSince(later, DAY, at('10:20'))).toBe(at('10:15'));
  });

  describe('closed with ✕', () => {
    const closed = plan({ alertClosedAt: at('09:20') });

    it('stays away for the rest of the day, also after the app was restarted (it’s saved with the plan)', () => {
      expect(dueSince(closed, DAY, at('09:21'))).toBeNull();
      expect(dueSince(closed, DAY, at('23:59'))).toBeNull();
    });

    it('is back for the next one: tomorrow, at a new time, or after a snooze', () => {
      expect(dueSince(closed, '2026-12-29', at('09:00', '2026-12-29'))).toBe(at('09:00', '2026-12-29'));
      expect(dueSince({ ...closed, time: '14:00' }, DAY, at('14:00'))).toBe(at('14:00'));
      expect(dueSince({ ...closed, snoozedUntil: at('11:00') }, DAY, at('11:00'))).toBe(at('11:00'));
    });
  });
});
