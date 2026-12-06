import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type ReminderItem } from '@/store/types';

import { planNotifications } from '../plan';

const state = (over: Partial<AppState> = {}): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  goalFolders: [],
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

describe('planNotifications', () => {
  it('only plans notifications in the future, in time order', () => {
    const now = new Date();
    const plan = planNotifications(state(), now);
    expect(plan.length).toBeGreaterThan(0);
    for (const n of plan) expect(n.date.getTime()).toBeGreaterThan(now.getTime());
    const times = plan.map((n) => n.date.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('never goes over the iOS limit of 64 pending notifications', () => {
    const now = Date.now();
    const reminders: ReminderItem[] = Array.from({ length: 200 }, (_, i) => ({
      id: `r${i}`,
      createdAt: now,
      updatedAt: now,
      listId: DEFAULT_LISTS[0].id,
      title: `Reminder ${i}`,
      done: false,
      remindAt: now + (i + 1) * 3_600_000,
    }));
    expect(planNotifications(state({ reminders })).length).toBeLessThanOrEqual(64);
  });

  it('skips reminders that are done or deleted', () => {
    const now = Date.now();
    const base = { createdAt: now, updatedAt: now, listId: DEFAULT_LISTS[0].id, title: 'Call', remindAt: now + 3_600_000 };
    const plan = planNotifications(
      state({
        reminders: [
          { ...base, id: 'done', done: true },
          { ...base, id: 'gone', done: false, deletedAt: now },
        ],
      }),
    );
    expect(plan.some((n) => n.id.includes('done') || n.id.includes('gone'))).toBe(false);
  });
});
