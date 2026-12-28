import { todayKey, type DayKey } from '@/lib/dates';
import { uid } from '@/lib/id';

import { addDays } from '@/lib/dates';

import { markActive, markEarly, markPlanned, markPlannedAhead } from './stats';
import { setState } from '../store';
import type { Task } from '../types';

export type TaskInput = Pick<Task, 'title' | 'date' | 'repeat' | 'reminder'> &
  Partial<Pick<Task, 'notes' | 'time' | 'duration' | 'color' | 'icon'>>;

export function addTask(input: TaskInput): Task {
  const now = Date.now();
  const task: Task = {
    id: uid('t_'),
    createdAt: now,
    updatedAt: now,
    completedDates: [],
    ...input,
  };
  setState((s) => ({ tasks: [...s.tasks, task] }));
  plannedFor(task.date);
  return task;
}

/**
 * Streak rule: a day counts once you either finish one thing (any plan, habit,
 * reminder, goal step or focus session) or plan your day. Planning means adding
 * or moving a plan onto today, or onto tomorrow the night before.
 */
function plannedFor(date: DayKey) {
  const t = todayKey();
  if (date === t || date === addDays(t, 1)) markPlanned(t);
  if (date === addDays(t, 1)) markPlannedAhead(t);
}

/** A one-off plan moved to a later day counts as pushed back once more. */
function pushed(x: Task, date: DayKey): Pick<Task, 'pushedBack'> | object {
  return x.repeat === 'none' && date > x.date ? { pushedBack: (x.pushedBack ?? 0) + 1 } : {};
}

export function updateTask(id: string, patch: Partial<Task>) {
  setState((s) => ({
    tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...(patch.date && !patch.deletedAt ? pushed(t, patch.date) : {}), ...patch, updatedAt: Date.now() } : t)),
  }));
  if (patch.date && !patch.deletedAt) plannedFor(patch.date);
}

/** Soft delete so a future sync layer can propagate it. */
export function deleteTask(id: string) {
  updateTask(id, { deletedAt: Date.now() });
}

/** Remove just one occurrence of a repeating task. */
export function skipOccurrence(task: Task, day: DayKey) {
  updateTask(task.id, { skippedDates: [...(task.skippedDates ?? []), day] });
}

export function toggleTask(task: Task, day: DayKey) {
  const key = task.repeat === 'none' ? task.date : day;
  const done = task.completedDates.includes(key);
  updateTask(task.id, {
    completedDates: done ? task.completedDates.filter((d) => d !== key) : [...task.completedDates, key],
    // Ticking a missed one means it got done after all: it's no longer missed.
    ...(!done && task.missedDates?.includes(key) ? { missedDates: task.missedDates.filter((d) => d !== key) } : {}),
    snoozedUntil: null,
  });
  if (!done) {
    markActive(todayKey());
    if (key === todayKey() && new Date().getHours() < 8) markEarly();
  }
  return !done;
}

/** "Do it today": move an overdue one-off task to today. */
export function moveToToday(ids: string[]) {
  const t = todayKey();
  const set = new Set(ids);
  setState((s) => ({
    tasks: s.tasks.map((x) =>
      set.has(x.id) && x.repeat === 'none' ? { ...x, ...pushed(x, t), date: t, time: null, updatedAt: Date.now() } : x,
    ),
  }));
  if (ids.length) plannedFor(t);
}

/** "Remind me later": hide the reminder now and bring it back after `minutes`. */
export function snoozeTask(id: string, minutes: number) {
  updateTask(id, { snoozedUntil: Date.now() + minutes * 60_000 });
}

/** "I'm on it" from a Relentless notification: stop chasing this plan today. */
export function startTask(id: string) {
  updateTask(id, { startedAt: Date.now(), snoozedUntil: null });
}

/** ✕ on its Due now alert: that alert stays away. The plan's next one shows again. */
export function closeAlert(id: string) {
  updateTask(id, { alertClosedAt: Date.now() });
}

/** Move one-off plans to another day (keeps their time). Returns [id, oldDate] pairs for undo. */
export function moveToDay(ids: string[], date: DayKey): [string, DayKey][] {
  const set = new Set(ids);
  const moved: [string, DayKey][] = [];
  setState((s) => ({
    tasks: s.tasks.map((x) => {
      if (!set.has(x.id) || x.repeat !== 'none') return x;
      moved.push([x.id, x.date]);
      return { ...x, ...pushed(x, date), date, snoozedUntil: null, updatedAt: Date.now() };
    }),
  }));
  if (moved.length) plannedFor(date);
  return moved;
}

export function restoreDates(moved: [string, DayKey][]) {
  const map = new Map(moved);
  // Undo of a move: it wasn't pushed back after all.
  setState((s) => ({
    tasks: s.tasks.map((x) => {
      if (!map.has(x.id)) return x;
      const date = map.get(x.id)!;
      const undoPush = date < x.date && x.pushedBack ? { pushedBack: x.pushedBack - 1 } : {};
      return { ...x, ...undoPush, date, updatedAt: Date.now() };
    }),
  }));
}

/**
 * Mark one occurrence as missed (or not missed again). A missed plan stays on
 * its day, closed: no more nudges or Due now alerts, and it counts in
 * "missed this week". Marking it missed takes away a tick it had.
 * Returns whether it's missed now.
 */
export function setMissed(task: Task, day: DayKey, missed: boolean): boolean {
  const key = task.repeat === 'none' ? task.date : day;
  const list = task.missedDates ?? [];
  updateTask(task.id, {
    missedDates: missed ? (list.includes(key) ? list : [...list, key]) : list.filter((d) => d !== key),
    ...(missed ? { completedDates: task.completedDates.filter((d) => d !== key), snoozedUntil: null } : {}),
  });
  return missed;
}
