import { describe, expect, it } from '@jest/globals';

import { deviceZone, placeForZone, sunTimes } from '@/lib/sun';
import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Task } from '@/store/types';

import { ACTIVITY_MAX_ROWS, dayParts, nextPartChange, partAt, sunDrop, todayActivityProps } from '../activity';

const day = '2026-12-09';
const task = (id: string, title: string, time?: string, done = false): Task =>
  ({ id, title, date: day, time, repeat: 'none', completedDates: done ? [day] : [], reminder: null, createdAt: 0, updatedAt: 0 }) as unknown as Task;
const state = (over: Partial<AppState> = {}): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  goalFolders: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true, name: 'Sham' },
  stats: DEFAULT_STATS,
  timer: DEFAULT_TIMER,
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
  ...over,
});

describe('todayActivityProps', () => {
  it('is empty when nothing is on today', () => {
    expect(todayActivityProps(state(), day)).toBeNull();
  });

  it('greets by name, counts progress, lists open plans first', () => {
    const p = todayActivityProps(state({ tasks: [task('a', 'Gym', '07:00', true), task('b', 'Read'), task('c', 'Call bank', '10:00'), task('d', 'Walk'), task('e', 'Write')] }), day)!;
    expect(p.greeting).toContain('Sham');
    expect(p.done).toBe(1);
    expect(p.total).toBe(5);
    // Every plan is on the card (it pages through them), open ones first.
    expect(p.rows).toHaveLength(5);
    expect(p.rows.slice(0, 4).every((r) => !r.done)).toBe(true);
    expect(p.rows[4]).toMatchObject({ id: 'a', done: true });
    expect(p.rows[0].day).toBe(day);
    expect(p.page).toBe(0);
    expect(p.queue).toEqual([]);
    expect(p.allDone).toBe(false);
    // Sky is the default card colour; the app colour is a choice.
    expect(p.look).toBe('sky');
    expect(todayActivityProps(state({ tasks: [task('a', 'Gym')], settings: { ...DEFAULT_SETTINGS, todayCardColor: 'app' } }), day)!.look).toBe('app');
  });

  it('stays under the 4 KB iOS allows a Live Activity, even on a busy day', () => {
    const long = 'Plan the week’s priorities and review every goal folder carefully today';
    const tasks = Array.from({ length: 30 }, (_, i) => task(`task_${i}_abcdefghijklmnop`, long, '18:00'));
    const p = todayActivityProps(state({ tasks }), day)!;
    expect(p.rows).toHaveLength(ACTIVITY_MAX_ROWS);
    p.artDir = `file:///private/var/mobile/Containers/Shared/AppGroup/${'X'.repeat(36)}/activity-art/`;
    // Every row ticked on the card, waiting for the app.
    p.queue = p.rows.map((r) => ({ k: 'task' as const, id: r.id, day: r.day, done: true, count: 1, at: Date.now() }));
    expect(new TextEncoder().encode(JSON.stringify(p)).length).toBeLessThan(4096);
  });

  it('shows today’s reminders and knows when the day is done', () => {
    const remindAt = new Date(2026, 11, 9, 15, 0).getTime();
    const p = todayActivityProps(
      state({ tasks: [task('a', 'Gym', '07:00', true)], reminders: [{ id: 'r', createdAt: 0, updatedAt: 0, listId: DEFAULT_LISTS[0].id, title: 'Call mum', done: false, remindAt }] }),
      day,
    )!;
    expect(p.reminders).toContain('Call mum');
    expect(p.allDone).toBe(true);
  });
});

describe('time of day', () => {
  // The day sham saw "Good afternoon" in London after a 15:51 sunset. The
  // parts are checked for the test machine's own zone, so it works anywhere.
  const london: [number, number] = [51.5, -0.1];
  const here = placeForZone(deviceZone(), new Date(2026, 11, 12).getTimezoneOffset());
  const dec12 = '2026-12-12';
  const parts = dayParts('Sham', dec12, here);
  const sun = sunTimes(new Date(2026, 11, 12, 12), ...here)!;
  const rise = sun.sunrise.getTime();
  const set = sun.sunset.getTime();
  const min = 60000;

  it('works out London sunset on 12 December as about 15:51 UTC', () => {
    const ldn = sunTimes(new Date(Date.UTC(2026, 11, 12, 12)), ...london)!;
    expect(ldn.sunset.toISOString().slice(11, 16)).toMatch(/^15:5[01]$/);
    expect(ldn.sunrise.toISOString().slice(11, 16)).toMatch(/^07:5[67]$/);
  });

  it('switches the picture with the real sunrise and sunset', () => {
    expect(partAt(parts, rise - 60 * min).art).toBe('night');
    expect(partAt(parts, rise).art).toBe('morning');
    expect(partAt(parts, set - 60 * min).art).toBe('afternoon');
    expect(partAt(parts, set - 30 * min).art).toBe('evening');
    expect(partAt(parts, set + 29 * min).art).toBe('evening');
    expect(partAt(parts, set + 50 * min).art).toBe('night');
  });

  it('greets by the time and the sun', () => {
    expect(partAt(parts, rise).greeting).toContain('Good morning, Sham');
    expect(partAt(parts, new Date(2026, 11, 12, 13).getTime()).greeting).toContain('Good afternoon, Sham');
    expect(partAt(parts, set - 30 * min).greeting).toContain('Good evening, Sham');
    expect(partAt(parts, set + 50 * min).icon).toBe('🌙');
  });

  it('falls back to fixed hours where the sun never sets or rises', () => {
    const polar = dayParts(undefined, dec12, [80, 15]);
    expect(polar.map((p) => p.art)).toEqual(['night', 'morning', 'afternoon', 'evening', 'night']);
    expect(partAt(polar, new Date(2026, 11, 12, 2).getTime()).greeting).toContain('Up late');
  });

  it('raises the sun through the morning and sets it in the evening', () => {
    expect(sunDrop(parts, rise - 30 * min)).toBe(50);
    expect(sunDrop(parts, new Date(2026, 11, 12, 11, 59).getTime())).toBeLessThan(3);
    expect(sunDrop(parts, set - 45 * min)).toBe(0);
    expect(sunDrop(parts, set + 39 * min)).toBeGreaterThan(27);
    expect(sunDrop(parts, set + 60 * min)).toBe(0);
  });

  it('asks iOS to redraw when the next part of the day starts', () => {
    expect(nextPartChange(parts, dec12, new Date(set - 60 * min)).getTime()).toBe(set - 45 * min);
    expect(nextPartChange(parts, dec12, new Date(set)).getTime()).toBe(set + 40 * min);
    const late = nextPartChange(parts, dec12, new Date(set + 60 * min));
    expect([late.getHours(), late.getMinutes()]).toEqual([23, 59]);
  });

  it('carries the parts on the card', () => {
    const p = todayActivityProps(state({ tasks: [task('a', 'Gym', '07:00')] }), day, new Date(2026, 11, 9, 9), here)!;
    expect(p.parts.length).toBeGreaterThanOrEqual(5);
    expect(p.greeting).toBe(partAt(p.parts, new Date(2026, 11, 9, 9).getTime()).greeting);
  });
});
