import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Task } from '@/store/types';

import { ACTIVITY_ROWS, dayParts, nextPartChange, partAt, sunDrop, todayActivityProps } from '../activity';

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
    expect(p.rows).toHaveLength(ACTIVITY_ROWS);
    expect(p.rows.every((r) => !r.done)).toBe(true);
    expect(p.more).toContain('2');
    expect(p.allDone).toBe(false);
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
  const parts = dayParts('Sham');

  it('greets by the hour, not always "Good morning"', () => {
    expect(partAt(parts, 8).greeting).toContain('Good morning, Sham');
    expect(partAt(parts, 16).greeting).toContain('Good afternoon, Sham');
    expect(partAt(parts, 18).greeting).toContain('Good evening, Sham');
    expect(partAt(parts, 21).icon).toBe('🌙');
    expect(partAt(parts, 2).greeting).toContain('Up late');
  });

  it('picks the picture for each part of the day', () => {
    expect([5, 13, 18, 22, 2].map((h) => partAt(parts, h).art)).toEqual(['morning', 'afternoon', 'evening', 'night', 'night']);
  });

  it('raises the sun through the morning and sets it in the evening', () => {
    expect(sunDrop('morning', 5)).toBe(50);
    expect(sunDrop('morning', 8, 30)).toBe(25);
    expect(sunDrop('morning', 12)).toBe(0);
    expect(sunDrop('evening', 17)).toBe(0);
    expect(sunDrop('evening', 20)).toBe(30);
    expect(sunDrop('night', 22)).toBe(0);
  });

  it('uses the hour it was drawn at', () => {
    const p = todayActivityProps(state({ tasks: [task('a', 'Gym', '07:00')] }), day, new Date(2026, 11, 9, 16, 8))!;
    expect(p.greeting).toContain('Good afternoon');
    expect(p.parts).toHaveLength(5);
  });

  it('asks iOS to redraw when the next part of the day starts', () => {
    expect(nextPartChange(day, new Date(2026, 11, 9, 9, 30)).getHours()).toBe(12);
    expect(nextPartChange(day, new Date(2026, 11, 9, 16, 8)).getHours()).toBe(17);
    expect(nextPartChange(day, new Date(2026, 11, 9, 18, 0)).getHours()).toBe(20);
    const late = nextPartChange(day, new Date(2026, 11, 9, 21, 0));
    expect([late.getHours(), late.getMinutes()]).toEqual([23, 59]);
  });
});
