import { addDays, diffDays, todayKey, type DayKey } from '@/lib/dates';

import { entitlementsFor } from '@/lib/premium';

import { getState, setState } from '../store';
import type { Plan } from '../types';

export function markActive(day: DayKey = todayKey()) {
  const { stats, settings } = getState();
  if (stats.activeDays.includes(day)) return;
  const activeDays = [...stats.activeDays, day].sort().slice(-400);
  const streak = currentStreak(activeDays, day, hasStreakGrace(settings.plan));
  setState(() => ({ stats: { ...stats, activeDays, bestStreak: Math.max(stats.bestStreak, streak) } }));
}

export function markPlanned(day: DayKey = todayKey()) {
  const { stats } = getState();
  if (!stats.plannedDays.includes(day)) {
    setState(() => ({ stats: { ...stats, plannedDays: [...stats.plannedDays, day].slice(-400) } }));
  }
  markActive(day);
}

/** A day list in stats, kept to the last 400 days like activeDays. */
function addDay(list: DayKey[] | undefined, day: DayKey): DayKey[] | null {
  const l = Array.isArray(list) ? list : [];
  return l.includes(day) ? null : [...l, day].sort().slice(-400);
}

/** A plan was finished before 8am today. */
export function markEarly(day: DayKey = todayKey()) {
  const { stats } = getState();
  const earlyDays = addDay(stats.earlyDays, day);
  if (earlyDays) setState(() => ({ stats: { ...stats, earlyDays } }));
}

/** Today you planned tomorrow (the night-before planner milestone). */
export function markPlannedAhead(day: DayKey = todayKey()) {
  const { stats } = getState();
  const plannedAheadDays = addDay(stats.plannedAheadDays, day);
  if (plannedAheadDays) setState(() => ({ stats: { ...stats, plannedAheadDays } }));
}

/** The flame was held on the welcome screen (kept from the first time). */
export function markPromise(day: DayKey = todayKey()) {
  const { stats } = getState();
  if (!stats.promiseDay) setState(() => ({ stats: { ...stats, promiseDay: day } }));
}

/** The Day 365 moment was shown: never again. */
export function markSummitShown() {
  const { stats } = getState();
  if (!stats.summitShownAt) setState(() => ({ stats: { ...stats, summitShownAt: Date.now() } }));
}

/** Remember that today's "Day done" moment was shown. */
export function markCelebrated(day: DayKey = todayKey()) {
  const { stats } = getState();
  setState(() => ({ stats: { ...stats, celebratedDay: day } }));
}

/**
 * How a streak counts (sham, 2026-12-10):
 * - A day is "active" once you finish one thing or plan your day.
 * - Premium only: miss one day and the streak is paused, not lost: be active the next day and
 *   it carries on (the missed day doesn't add to the count). This grace isn't
 *   advertised, and it can be used at most once in any 7 days so every-other-day
 *   can't keep a streak alive forever.
 * - Miss two days in a row and it ends; the next active day starts again at 1.
 * - Free: miss one day and it ends.
 */
export const hasStreakGrace = (plan: Plan) => entitlementsFor(plan).has('streakGrace');

export const GRACE_EVERY_DAYS = 7;

export interface StreakInfo {
  /** Active days in the current run. */
  streak: number;
  /** Yesterday was missed but the streak can still be saved today. */
  paused: boolean;
}

export function streakInfo(activeDays: DayKey[], today: DayKey = todayKey(), grace = false): StreakInfo {
  const set = new Set(activeDays);
  const yesterday = addDays(today, -1);
  let d: DayKey;
  let lastGrace: DayKey | null = null;
  let paused = false;
  if (set.has(today)) d = today;
  else if (set.has(yesterday)) d = yesterday;
  else if (grace && set.has(addDays(today, -2))) {
    d = addDays(today, -2);
    lastGrace = yesterday;
    paused = true;
  } else return { streak: 0, paused: false };

  let n = 0;
  for (;;) {
    if (set.has(d)) {
      n++;
      d = addDays(d, -1);
      continue;
    }
    // One missed day, with an active day before it and no other grace within a week.
    const before = addDays(d, -1);
    if (grace && set.has(before) && (lastGrace === null || diffDays(d, lastGrace) >= GRACE_EVERY_DAYS)) {
      lastGrace = d;
      d = before;
      continue;
    }
    break;
  }
  return { streak: n, paused };
}

/** The current streak's length (see streakInfo). */
export function currentStreak(activeDays: DayKey[], today: DayKey = todayKey(), grace = false): number {
  return streakInfo(activeDays, today, grace).streak;
}

/** The longest run in a sorted list of active days, using the same grace rule. */
export function longestStreak(sortedDays: DayKey[], grace = false): number {
  let best = 0;
  let run = 0;
  let prev: DayKey | null = null;
  let lastGrace: DayKey | null = null;
  for (const d of sortedDays) {
    const gap = prev ? diffDays(prev, d) : 0;
    if (prev && gap === 1) run++;
    else if (grace && prev && gap === 2 && (lastGrace === null || diffDays(lastGrace, addDays(d, -1)) >= GRACE_EVERY_DAYS)) {
      run++;
      lastGrace = addDays(d, -1);
    } else {
      run = 1;
      lastGrace = null;
    }
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}
