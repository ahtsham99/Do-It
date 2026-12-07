import { todayKey } from '@/lib/dates';

import { markActive } from './stats';
import { setState } from '../store';
import type { AppState, Habit, ReminderItem, Task } from '../types';

/** Same shape as WidgetAction in src/features/widget/plan.ts (kept here so the store doesn't import features). */
export interface TapFromWidget {
  k: 'task' | 'habit' | 'reminder';
  id: string;
  day: string;
  done: boolean;
  count: number;
  at: number;
}

function applyTask(t: Task, a: TapFromWidget, now: number): Task {
  const key = t.repeat === 'none' ? t.date : a.day;
  const has = t.completedDates.includes(key);
  if (has === a.done) return t;
  return {
    ...t,
    completedDates: a.done ? [...t.completedDates, key] : t.completedDates.filter((d) => d !== key),
    snoozedUntil: a.done ? null : t.snoozedUntil,
    updatedAt: now,
  };
}

function applyHabit(h: Habit, a: TapFromWidget, now: number): Habit {
  const target = Math.max(1, h.perDay ?? 1);
  const has = h.history.includes(a.day);
  const history = a.done ? (has ? h.history : [...h.history, a.day].sort()) : h.history.filter((d) => d !== a.day);
  if (target === 1) {
    if (has === a.done) return h;
    return { ...h, history, updatedAt: now };
  }
  const count = Math.max(0, Math.min(target, Math.round(a.count)));
  if (has === a.done && (h.counts?.[a.day] ?? (has ? target : 0)) === count) return h;
  return { ...h, history, counts: { ...(h.counts ?? {}), [a.day]: count }, updatedAt: now };
}

function applyReminder(r: ReminderItem, a: TapFromWidget, now: number): ReminderItem {
  if (r.done === a.done) return r;
  return { ...r, done: a.done, doneAt: a.done ? a.at : null, snoozedUntil: a.done ? null : r.snoozedUntil, updatedAt: now };
}

/** Replace one live item; returns the same array when nothing changed. */
function swap<T extends { id: string; deletedAt?: number | null }>(list: T[], id: string, fn: (x: T) => T): T[] {
  const i = list.findIndex((x) => x.id === id);
  if (i < 0 || list[i].deletedAt) return list;
  const next = fn(list[i]);
  if (next === list[i]) return list;
  const out = list.slice();
  out[i] = next;
  return out;
}

/**
 * Work out the state after the widget taps. Pure, for tests. Items that were
 * deleted meanwhile are skipped; nothing is ever removed.
 */
export function withWidgetTaps(state: Pick<AppState, 'tasks' | 'habits' | 'reminders'>, actions: TapFromWidget[], now = Date.now()) {
  let { tasks, habits, reminders } = state;
  let finished = false;
  for (const a of actions) {
    if (a.k === 'task') {
      const before = tasks;
      tasks = swap(tasks, a.id, (t) => applyTask(t, a, now));
      if (a.done && tasks !== before) finished = true;
    } else if (a.k === 'habit') {
      const before = habits;
      habits = swap(habits, a.id, (h) => applyHabit(h, a, now));
      if ((a.done || a.count > 0) && habits !== before) finished = true;
    } else if (a.k === 'reminder') {
      const before = reminders;
      reminders = swap(reminders, a.id, (r) => applyReminder(r, a, now));
      if (a.done && reminders !== before) finished = true;
    }
  }
  return { tasks, habits, reminders, finished };
}

/** Bring ticks made on the home-screen widgets into the app. Returns true if anything changed. */
export function applyWidgetTaps(actions: TapFromWidget[]): boolean {
  if (!actions.length) return false;
  let changed = false;
  let finished = false;
  setState((s) => {
    const next = withWidgetTaps(s, actions);
    finished = next.finished;
    const patch: Partial<AppState> = {};
    if (next.tasks !== s.tasks) patch.tasks = next.tasks;
    if (next.habits !== s.habits) patch.habits = next.habits;
    if (next.reminders !== s.reminders) patch.reminders = next.reminders;
    changed = Object.keys(patch).length > 0;
    return patch;
  });
  // Ticking something off today counts as showing up, same as in the app.
  if (finished && actions.some((a) => a.day === todayKey())) markActive(todayKey());
  return changed;
}
