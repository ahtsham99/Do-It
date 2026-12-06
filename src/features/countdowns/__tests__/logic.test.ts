import { describe, expect, it } from '@jest/globals';

import { planCountdownAlerts } from '../alerts';
import { daysUntil, groupCountdowns, isUpcoming, occurrence } from '../logic';
import type { AppState, Countdown } from '@/store/types';

const cd = (over: Partial<Countdown>): Countdown => ({ id: 'c', title: 'X', date: '2026-12-25', category: 'Events', icon: '✨', color: '#000000', createdAt: 0, updatedAt: 0, ...over });

describe('countdown dates', () => {
  it('a one-off countdown keeps its own date, even when past', () => {
    expect(occurrence(cd({}), '2027-01-10')).toEqual({ start: '2026-12-25', end: '2026-12-25' });
    expect(daysUntil(cd({}), '2026-12-20')).toBe(5);
    expect(daysUntil(cd({}), '2026-12-27')).toBe(-2);
    expect(isUpcoming(cd({}), '2026-12-26')).toBe(false);
  });

  it('a yearly birthday moves to next year once it has passed', () => {
    const b = cd({ date: '1990-03-30', repeat: 'yearly' });
    expect(occurrence(b, '2026-12-06').start).toBe('2027-03-30');
    expect(occurrence(b, '2027-03-30').start).toBe('2027-03-30');
    expect(daysUntil(b, '2027-03-29')).toBe(1);
    expect(isUpcoming(b, '2030-01-01')).toBe(true);
  });

  it('29 February falls on 28 February in other years and back on the 29th in leap years', () => {
    const b = cd({ date: '2024-02-29', repeat: 'yearly' });
    expect(occurrence(b, '2026-01-01').start).toBe('2026-02-28');
    expect(occurrence(b, '2027-12-01').start).toBe('2028-02-29');
  });

  it('weekly and monthly', () => {
    expect(occurrence(cd({ date: '2026-12-01', repeat: 'weekly' }), '2026-12-09').start).toBe('2026-12-15');
    expect(occurrence(cd({ date: '2026-12-01', repeat: 'weekly' }), '2026-12-08').start).toBe('2026-12-08');
    expect(occurrence(cd({ date: '2026-01-31', repeat: 'monthly' }), '2026-02-10').start).toBe('2026-02-28');
    expect(occurrence(cd({ date: '2026-01-31', repeat: 'monthly' }), '2026-03-01').start).toBe('2026-03-31');
  });

  it('a countdown with an end date counts as now until its last day', () => {
    const h = cd({ date: '2026-12-20', endDate: '2026-12-27' });
    expect(daysUntil(h, '2026-12-19')).toBe(1);
    expect(daysUntil(h, '2026-12-23')).toBe(0);
    expect(isUpcoming(h, '2026-12-27')).toBe(true);
    expect(daysUntil(h, '2026-12-29')).toBe(-2);
  });

  it('groups put repeating countdowns with the upcoming ones', () => {
    const items = [cd({ id: 'past', date: '2026-01-01' }), cd({ id: 'bday', date: '2000-01-10', repeat: 'yearly' }), cd({ id: 'soon', date: '2026-12-10' })];
    expect(groupCountdowns(items, '2026-12-06')[0].items.map((c) => c.id)).toEqual(['soon', 'bday', 'past']);
  });
});

describe('countdown alerts', () => {
  const state = (countdowns: Countdown[]) => ({ countdowns, settings: { dailyPromptTime: '08:00', use24h: true } }) as unknown as AppState;

  it('only countdowns with an alert get one, at their time or the morning time', () => {
    const now = new Date(2026, 11, 6, 12, 0);
    const out = planCountdownAlerts(
      state([cd({ id: 'a', date: '2026-12-25', alert: 1 }), cd({ id: 'b', date: '2026-12-10', time: '18:30', alert: 0 }), cd({ id: 'c', date: '2026-12-09' })]),
      now,
    );
    expect(out.map((n) => [n.id, n.date.getDate(), n.date.getHours(), n.date.getMinutes()])).toEqual([
      ['countdown-a-2026-12-25', 24, 8, 0],
      ['countdown-b-2026-12-10', 10, 18, 30],
    ]);
  });

  it('a repeating countdown whose alert has passed alerts for the next one', () => {
    const now = new Date(2026, 11, 6, 12, 0);
    const out = planCountdownAlerts(state([cd({ id: 'w', date: '2026-12-06', repeat: 'weekly', alert: 0 })]), now);
    expect(out[0].id).toBe('countdown-w-2026-12-13');
  });
});
