import { toKey, todayKey, type DayKey } from '@/lib/dates';
import { uid } from '@/lib/id';

import { stepHabit } from './habits';
import { markActive } from './stats';
import { getState, setState } from '../store';
import { DEFAULT_TIMER, type TimerMode, type TimerState } from '../types';

export interface StartTimerInput {
  minutes: number;
  mode?: TimerMode;
  label?: string;
  taskId?: string | null;
  habitId?: string | null;
  rounds?: number;
  round?: number;
  roundMinutes?: number;
  /** Stopwatch: count up (minutes is then the safety cap). */
  countUp?: boolean;
}

/** A stopwatch stops on its own after this long, so a forgotten one can't run for days. */
export const STOPWATCH_CAP_MIN = 4 * 60;

/** Seconds a stopwatch has been running (or a timer has done) so far. */
export function elapsedSec(t: TimerState, now = Date.now()) {
  return Math.max(0, t.durationSec - remainingSec(t, now));
}

/** What the clock shows: time left on a timer, time elapsed on a stopwatch. */
export function shownSec(t: TimerState, now = Date.now()) {
  return t.countUp ? elapsedSec(t, now) : remainingSec(t, now);
}

/** Seconds left on the timer right now. */
export function remainingSec(t: TimerState, now = Date.now()) {
  if (t.status === 'running' && t.endsAt) return Math.max(0, Math.round((t.endsAt - now) / 1000));
  if (t.status === 'paused') return t.remainingSec;
  return t.durationSec;
}

export function startTimer({ minutes, mode = 'focus', label = '', taskId = null, habitId = null, rounds = 1, round = 1, roundMinutes, countUp }: StartTimerInput) {
  const durationSec = Math.round(minutes * 60);
  const now = Date.now();
  setState(() => ({
    timer: {
      status: 'running',
      mode,
      durationSec,
      endsAt: now + durationSec * 1000,
      remainingSec: durationSec,
      startedAt: now,
      label,
      taskId,
      habitId,
      rounds,
      round,
      roundMinutes: roundMinutes ?? (mode === 'focus' ? minutes : undefined),
      ...(countUp ? { countUp: true } : {}),
    },
  }));
}

export function pauseTimer() {
  const t = getState().timer;
  if (t.status !== 'running') return;
  setState(() => ({ timer: { ...t, status: 'paused', remainingSec: remainingSec(t), endsAt: null } }));
}

export function resumeTimer() {
  const t = getState().timer;
  if (t.status !== 'paused') return;
  setState(() => ({ timer: { ...t, status: 'running', endsAt: Date.now() + t.remainingSec * 1000 } }));
}

export function addMinutes(min: number) {
  const t = getState().timer;
  const add = min * 60;
  if (t.status === 'running' && t.endsAt) {
    setState(() => ({ timer: { ...t, durationSec: t.durationSec + add, endsAt: t.endsAt! + add * 1000 } }));
  } else if (t.status === 'paused') {
    setState(() => ({ timer: { ...t, durationSec: t.durationSec + add, remainingSec: t.remainingSec + add } }));
  }
}

const KEEP_SESSIONS_DAYS = 400;

function record(t: TimerState, completed: boolean, day: DayKey = todayKey()) {
  const focusedSec = t.durationSec - remainingSec(t);
  const minutes = Math.round(focusedSec / 60);
  // Ignore sessions abandoned within the first minute.
  if (!completed && minutes < 1) return;
  const now = Date.now();
  // Keep about 13 months of history (stats look back six months).
  const oldest = toKey(new Date(now - KEEP_SESSIONS_DAYS * 86_400_000));
  setState((s) => ({
    sessions: [
      ...s.sessions,
      {
        id: uid('f_'),
        createdAt: now,
        updatedAt: now,
        mode: t.mode,
        label: t.label,
        plannedMin: Math.round(t.durationSec / 60),
        minutes: completed ? Math.round(t.durationSec / 60) : minutes,
        completed,
        day,
        taskId: t.taskId ?? null,
        habitId: t.habitId ?? null,
      },
    ].filter((x) => x.day >= oldest),
  }));
}

/** Give up early. Partial focus time still counts in your history. */
export function stopTimer() {
  const t = getState().timer;
  if (t.status === 'idle') return;
  if (t.mode === 'focus') record(t, false);
  setState(() => ({ timer: { ...DEFAULT_TIMER, durationSec: t.durationSec, remainingSec: t.durationSec, mode: 'focus' } }));
}

/** Records a finished focus session, ticks a linked habit and counts toward the streak. */
function finishFocus(t: TimerState, day: DayKey) {
  record(t, true, day);
  markActive(day);
  const habit = t.habitId ? getState().habits.find((h) => h.id === t.habitId && !h.deletedAt) : null;
  if (habit && !habit.history.includes(day)) stepHabit(habit, day);
}

/**
 * Called when the end time passes. Records the session, ticks a linked habit,
 * counts toward the streak, and returns what just finished.
 */
export function completeTimer(): TimerState | null {
  const t = getState().timer;
  if (t.status !== 'running') return null;
  if (t.mode === 'focus') {
    // The day it finished, not the day the app was next opened (a late-night
    // session noticed the next morning belongs to the night before).
    const day = t.endsAt ? toKey(new Date(Math.min(t.endsAt, Date.now()))) : todayKey();
    finishFocus(t, day);
  }
  setState(() => ({ timer: { ...t, status: 'idle', endsAt: null, remainingSec: 0 } }));
  return t;
}

/**
 * Stop a stopwatch and save the time as a finished session (a minute or
 * more). Returns the minutes saved, or 0 if it was too short to keep.
 */
export function finishStopwatch(): number {
  const t = getState().timer;
  if (t.status === 'idle') return 0;
  const done = elapsedSec(t);
  const minutes = Math.round(done / 60);
  if (minutes >= 1) finishFocus({ ...t, durationSec: done, endsAt: null, remainingSec: 0, status: 'paused' }, todayKey());
  setState(() => ({ timer: { ...DEFAULT_TIMER, durationSec: t.durationSec, remainingSec: t.durationSec } }));
  return minutes >= 1 ? minutes : 0;
}

/** Return to a clean, ready-to-start timer. */
export function resetTimer(minutes?: number) {
  const sec = Math.round((minutes ?? getState().settings.focusMinutes) * 60);
  setState(() => ({ timer: { ...DEFAULT_TIMER, durationSec: sec, remainingSec: sec } }));
}
