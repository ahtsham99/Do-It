import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Task } from '@/store/types';

import { ACTIVITY_ROWS, todayActivityProps } from '../activity';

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
