import { describe, expect, it } from '@jest/globals';

import { addDays, todayKey } from '@/lib/dates';
import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Task } from '@/store/types';

import { widgetPropsFor, widgetTimeline } from '../plan';

const state = (over: Partial<AppState> = {}): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true },
  stats: DEFAULT_STATS,
  timer: DEFAULT_TIMER,
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
  ...over,
});

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  createdAt: 0,
  updatedAt: 0,
  title: `Task ${id}`,
  date: todayKey(),
  time: null,
  reminder: null,
  repeat: 'none',
  completedDates: [],
  ...over,
});

describe('widget plan', () => {
  it('shows open plans in Today order (untimed first) and counts the rest', () => {
    const today = todayKey();
    const s = state({
      tasks: [
        task('a', { time: '18:00' }),
        task('b', { time: '08:00' }),
        task('c', { completedDates: [today] }),
        task('d'),
        task('e'),
        task('gone', { deletedAt: 1 }),
      ],
    });
    const p = widgetPropsFor(s, today, true);
    expect(p.left).toBe(4);
    expect(p.items.map((i) => i.title)).toEqual(['Task d', 'Task e', 'Task b']);
    expect(p.more).not.toBe('');
  });

  it('says so when nothing is planned', () => {
    const p = widgetPropsFor(state(), todayKey(), true);
    expect(p.left).toBe(0);
    expect(p.items).toEqual([]);
    expect(p.empty).not.toBe('');
  });

  it('turns over to tomorrow at midnight', () => {
    const today = todayKey();
    const s = state({ tasks: [task('t', { date: addDays(today, 1) })] });
    const [now, next] = widgetTimeline(s, today);
    expect(now.props.left).toBe(0);
    expect(next.props.left).toBe(1);
    expect(next.date.getHours()).toBe(0);
    expect(next.date.getTime()).toBeGreaterThan(now.date.getTime());
  });
});
