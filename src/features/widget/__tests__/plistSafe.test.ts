import { describe, expect, it, jest } from '@jest/globals';

import { addDays, todayKey } from '@/lib/dates';
import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState } from '@/store/types';

import { countdownTimeline, focusTimeline, habitsTimeline, notesTimeline, remindersTimeline, streakTimeline, widgetTimeline } from '../plan';
import { widgetTheme } from '../theme';

/*
 * iOS keeps widget timelines in UserDefaults, which only takes strings,
 * numbers, booleans, arrays and dictionaries. A null (or undefined in an array,
 * which arrives as null) throws there and stops the app (build 15). So whatever
 * the saved data looks like, the props sent to widgets must hold none.
 */
function unsafe(v: unknown, path = 'props'): string[] {
  if (v === null) return [path];
  if (typeof v === 'number') return Number.isFinite(v) ? [] : [`${path} (${v})`];
  if (typeof v === 'function' || typeof v === 'symbol' || typeof v === 'bigint') return [path];
  if (Array.isArray(v)) return v.flatMap((x, i) => (x === undefined ? [`${path}[${i}]`] : unsafe(x, `${path}[${i}]`)));
  if (typeof v === 'object' && v) return Object.entries(v).flatMap(([k, x]) => (x === undefined ? [] : unsafe(x, `${path}.${k}`)));
  return [];
}

const today = todayKey();
const now = Date.now();

// Saved data at its messiest: every optional field null, old or odd values.
const messy = (over: Partial<AppState['timer']> = {}): AppState => ({
  hydrated: true,
  tasks: [
    { id: 't1', createdAt: 0, updatedAt: 0, title: 'Plan', date: today, time: null, reminder: null, repeat: 'none', completedDates: [], color: null, snoozedUntil: null, startedAt: null },
    { id: 't2', createdAt: 0, updatedAt: 0, title: 'Timed', date: today, time: '09:00', duration: null as never, reminder: null, repeat: 'daily', completedDates: [today], color: null },
  ],
  habits: [
    { id: 'h1', createdAt: 0, updatedAt: 0, name: 'Water', icon: null as never, color: null as never, frequency: 'daily', timesPerWeek: 7, history: [], perDay: 8, counts: { [today]: 3 } },
    { id: 'h2', createdAt: 0, updatedAt: 0, name: 'Read', icon: '📖', color: '#123456', frequency: 'daily', timesPerWeek: 7, history: [today], order: undefined },
  ],
  goalFolders: [],
  countdowns: [
    { id: 'c1', createdAt: 0, updatedAt: 0, title: 'Trip', date: addDays(today, 3), time: null, endDate: null, alert: null, category: 'Events', icon: null as never, color: null as never },
    { id: 'c2', createdAt: 0, updatedAt: 0, title: 'Today', date: today, category: 'Events', icon: '✨', color: '#2F4F40' },
  ],
  settings: { ...DEFAULT_SETTINGS, onboarded: true, widgetStyle: undefined },
  stats: { ...DEFAULT_STATS, activeDays: [addDays(today, -1), today], bestStreak: 4 },
  timer: { ...DEFAULT_TIMER, ...over },
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [
    { id: 'r1', createdAt: 1, updatedAt: 1, listId: 'x', title: 'Call', done: false, remindAt: null as never },
    { id: 'r2', createdAt: 1, updatedAt: 1, listId: 'x', title: 'Soon', done: false, remindAt: now + 3_600_000 },
  ],
  notes: [
    { id: 'n1', createdAt: 0, updatedAt: 0, title: 'Idea', lines: [{ id: 'l1', text: 'one', check: true, done: false } as never], color: null, editedAt: 0 },
  ],
});

describe('widget props are safe for iOS storage', () => {
  const timers = {
    idle: {},
    running: { status: 'running' as const, endsAt: now + 60_000, startedAt: null },
    paused: { status: 'paused' as const, endsAt: null, startedAt: null, remainingSec: 90 },
    stopwatch: { status: 'running' as const, endsAt: now + 60_000, countUp: true, startedAt: now },
  };
  for (const [name, timer] of Object.entries(timers)) {
    it(`every widget, timer ${name}`, () => {
      const s = messy(timer);
      for (const style of ['colour', 'theme'] as const) {
        const theme = widgetTheme({ ...s.settings, widgetStyle: style });
        const all = {
          today: widgetTimeline(s, today),
          habits: habitsTimeline(s, today),
          reminders: remindersTimeline(s, today),
          countdown: countdownTimeline(s, today),
          streak: streakTimeline(s, today),
          notes: notesTimeline(s),
          focus: focusTimeline(s),
        };
        for (const [w, list] of Object.entries(all)) {
          for (const e of list) expect({ w, bad: unsafe({ ...e.props, theme }) }).toEqual({ w, bad: [] });
        }
      }
    });
  }
});

describe('plistSafe', () => {
  it('drops nulls, undefined and non-finite numbers at any depth, keeps the rest', () => {
    const { plistSafe } = jest.requireActual<typeof import('../plan')>('../plan');
    const out = plistSafe({ a: null, b: undefined, c: NaN, d: 0, e: '', f: false, g: [1, null, { h: null, i: 'x' }], j: { k: Infinity, l: 2 } });
    expect(out).toEqual({ d: 0, e: '', f: false, g: [1, { i: 'x' }], j: { l: 2 } });
    expect(unsafe(out)).toEqual([]);
  });
});
