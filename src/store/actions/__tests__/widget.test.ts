import { describe, expect, it } from '@jest/globals';

import type { Habit, ReminderItem, Task } from '@/store/types';

import { withWidgetTaps, type TapFromWidget } from '../widget';

const D = '2026-12-05';
const task = (over: Partial<Task> = {}): Task => ({ id: 't', createdAt: 0, updatedAt: 0, title: 'T', date: D, reminder: null, repeat: 'none', completedDates: [], ...over });
const habit = (over: Partial<Habit> = {}): Habit => ({ id: 'h', createdAt: 0, updatedAt: 0, name: 'H', icon: '', color: '', frequency: 'daily', timesPerWeek: 7, history: [], ...over });
const rem = (over: Partial<ReminderItem> = {}): ReminderItem => ({ id: 'r', createdAt: 0, updatedAt: 0, listId: 'l', title: 'R', done: false, ...over });
const tap = (over: Partial<TapFromWidget>): TapFromWidget => ({ k: 'task', id: 't', day: D, done: true, count: 1, at: 1, ...over });
const base = (over: { tasks?: Task[]; habits?: Habit[]; reminders?: ReminderItem[] } = {}) => ({ tasks: [task()], habits: [habit()], reminders: [rem()], ...over });

describe('widget taps', () => {
  it('ticks a task, and applying the same tap twice changes nothing more', () => {
    const once = withWidgetTaps(base(), [tap({})], 9);
    expect(once.tasks[0].completedDates).toEqual([D]);
    expect(once.finished).toBe(true);
    const twice = withWidgetTaps(once, [tap({})], 10);
    expect(twice.tasks).toBe(once.tasks);
  });

  it('ticks one day of a repeating task and can untick it', () => {
    const s = base({ tasks: [task({ repeat: 'daily', date: '2026-12-01', completedDates: ['2026-12-02'] })] });
    const on = withWidgetTaps(s, [tap({})]);
    expect(on.tasks[0].completedDates).toEqual(['2026-12-02', D]);
    const off = withWidgetTaps(on, [tap({ done: false, count: 0 })]);
    expect(off.tasks[0].completedDates).toEqual(['2026-12-02']);
  });

  it('applies taps in order: the last one wins', () => {
    const r = withWidgetTaps(base(), [tap({ at: 1 }), tap({ at: 2, done: false, count: 0 })]);
    expect(r.tasks[0].completedDates).toEqual([]);
  });

  it('checks in simple and counted habits', () => {
    const s = base({ habits: [habit(), habit({ id: 'w', perDay: 3, counts: { [D]: 1 } })] });
    const r = withWidgetTaps(s, [tap({ k: 'habit', id: 'h' }), tap({ k: 'habit', id: 'w', done: false, count: 2 })]);
    expect(r.habits[0].history).toEqual([D]);
    expect(r.habits[1].counts?.[D]).toBe(2);
    expect(r.habits[1].history).toEqual([]);
    const full = withWidgetTaps(r, [tap({ k: 'habit', id: 'w', done: true, count: 3 })]);
    expect(full.habits[1].history).toEqual([D]);
    expect(full.habits[1].counts?.[D]).toBe(3);
  });

  it('checks off a reminder at the time it was tapped', () => {
    const r = withWidgetTaps(base(), [tap({ k: 'reminder', id: 'r', at: 1234 })]);
    expect(r.reminders[0]).toMatchObject({ done: true, doneAt: 1234 });
  });

  it('skips deleted or unknown items and never removes anything', () => {
    const s = base({ tasks: [task({ deletedAt: 5 })] });
    const r = withWidgetTaps(s, [tap({}), tap({ id: 'nope' }), tap({ k: 'habit', id: 'nope' })]);
    expect(r.tasks).toBe(s.tasks);
    expect(r.habits).toBe(s.habits);
    expect(r.finished).toBe(false);
  });
});
