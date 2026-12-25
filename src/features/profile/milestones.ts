import { addDays, type DayKey } from '@/lib/dates';
import type { FocusSession, Goal, Habit, ReminderItem, Stats, Task } from '@/store/types';

/**
 * Milestones on the Profile page: small wins that show you're becoming more
 * disciplined (sham, 2026-12-24: "we need more"). Most are about showing up,
 * keeping your word and coming back after a slip, not just big totals.
 */

export interface Totals {
  plansDone: number;
  checkIns: number;
  focusMin: number;
  remindersDone: number;
  bestStreak: number;
  goalsDone: number;
  /** Days you showed up (planned your day or finished something). */
  activeDays: number;
  /** Days you planned. */
  plannedDays: number;
  goalSteps: number;
  /** Longest one focus session, in minutes. */
  longestFocus: number;
  /** Different days you focused on. */
  focusDays: number;
  /** Focus sessions that ran to the end. */
  focusFinished: number;
  /** Days with 3+ plans done and none missed. */
  perfectDays: number;
  /** Longest run of perfect days in a row. */
  perfectRun: number;
  /** Showed up on 1 January (any year). */
  newYearDays: number;
  /** One-off plans finished after being pushed back 3+ times. */
  finallyDone: number;
  /** Days a plan was finished before 8am. */
  earlyDays: number;
  /** Longest run of nights in a row you planned the next day. */
  plannedAheadRun: number;
  /** Still showing up 30+ days after holding the flame on the welcome screen (1 or 0). */
  keptPromise: number;
  /** Plans you marked as missed (owning it, not hiding it). */
  missesOwned: number;
  /** Longest run of daily check-ins on one habit. */
  bestHabitRun: number;
  /** Most habits checked in on one day. */
  mostHabitsInDay: number;
  /** Times you were back the day after missing one ("never miss twice"). */
  bounceBacks: number;
  /** Times you came back after 3+ days away. */
  comebacks: number;
}

export type MilestoneGroup = 'start' | 'show' | 'word' | 'habits' | 'focus' | 'goals' | 'back';

/** In the order they're shown on the "All milestones" page. */
export const GROUPS: { id: MilestoneGroup; label: string }[] = [
  { id: 'start', label: 'Getting started' },
  { id: 'show', label: 'Showing up' },
  { id: 'word', label: 'Keeping your word' },
  { id: 'habits', label: 'Habits' },
  { id: 'focus', label: 'Focus' },
  { id: 'goals', label: 'Goals and reminders' },
  { id: 'back', label: 'Bouncing back' },
];

export interface Milestone {
  id: string;
  icon: string;
  label: string;
  tint: string;
  group: MilestoneGroup;
  done: boolean;
  /** 0–1 towards it. */
  progress: number;
  /** The big one (a year, the only mountain): gold ring once earned. */
  special?: boolean;
}

type Def = { id: string; icon: string; label: string; tint: string; group: MilestoneGroup; special?: boolean; value: (t: Totals) => number; target: number };

// Ids are kept forever (old ones keep their meaning); add new ones anywhere.
const M: Def[] = [
  // Getting started
  { id: 'plan1', icon: '🌱', label: 'First plan done', tint: '#E3EEE6', group: 'start', value: (t) => t.plansDone, target: 1 },
  { id: 'planday1', icon: '🗓️', label: 'First day planned', tint: '#E6ECF6', group: 'start', value: (t) => t.plannedDays, target: 1 },
  { id: 'check1', icon: '✅', label: 'First check-in', tint: '#E1EEE7', group: 'start', value: (t) => t.checkIns, target: 1 },
  { id: 'focus1', icon: '⏱️', label: 'First focus', tint: '#E3E7FB', group: 'start', value: (t) => t.focusMin, target: 5 },
  { id: 'step1', icon: '👣', label: 'First goal step', tint: '#EEE9DF', group: 'start', value: (t) => t.goalSteps, target: 1 },

  // Showing up
  { id: 'streak3', icon: '✨', label: '3-day streak', tint: '#FBF0D9', group: 'show', value: (t) => t.bestStreak, target: 3 },
  { id: 'streak7', icon: '🔥', label: '7-day streak', tint: '#FBE7DD', group: 'show', value: (t) => t.bestStreak, target: 7 },
  { id: 'streak14', icon: '⚡', label: '2-week streak', tint: '#FBF3D6', group: 'show', value: (t) => t.bestStreak, target: 14 },
  { id: 'streak30', icon: '🏅', label: '30-day streak', tint: '#E5ECF2', group: 'show', value: (t) => t.bestStreak, target: 30 },
  { id: 'streak66', icon: '💪', label: '66-day streak', tint: '#F3E4DC', group: 'show', value: (t) => t.bestStreak, target: 66 },
  { id: 'streak100', icon: '💎', label: '100-day streak', tint: '#E0EEF6', group: 'show', value: (t) => t.bestStreak, target: 100 },
  { id: 'streak365', icon: 'art:summit', label: 'A year without stopping', tint: '#F6ECD8', special: true, group: 'show', value: (t) => t.bestStreak, target: 365 },
  { id: 'promise30', icon: '🤝', label: 'Kept the promise', tint: '#FBE7DD', group: 'show', value: (t) => t.keptPromise, target: 1 },
  { id: 'days50', icon: '📅', label: 'Showed up 50 days', tint: '#E8EEF3', group: 'show', value: (t) => t.activeDays, target: 50 },
  { id: 'days200', icon: 'art:shooting-star', label: 'Showed up 200 days', tint: '#24346B', group: 'show', value: (t) => t.activeDays, target: 200 },

  // Keeping your word
  { id: 'planned7', icon: '📝', label: 'Planned 7 days', tint: '#EDE7F7', group: 'word', value: (t) => t.plannedDays, target: 7 },
  { id: 'planned30', icon: '🧭', label: 'Planned 30 days', tint: '#E6ECF6', group: 'word', value: (t) => t.plannedDays, target: 30 },
  { id: 'plans10', icon: '☑️', label: '10 plans done', tint: '#E3EEE6', group: 'word', value: (t) => t.plansDone, target: 10 },
  { id: 'plans50', icon: '📋', label: '50 plans done', tint: '#EDE7F7', group: 'word', value: (t) => t.plansDone, target: 50 },
  { id: 'plans250', icon: '🏗️', label: '250 plans done', tint: '#EEE9DF', group: 'word', value: (t) => t.plansDone, target: 250 },
  { id: 'plans1000', icon: '🏆', label: '1,000 plans done', tint: '#F6ECD8', group: 'word', value: (t) => t.plansDone, target: 1000 },
  { id: 'perfect1', icon: '🌟', label: 'A perfect day', tint: '#FBF0D9', group: 'word', value: (t) => t.perfectDays, target: 1 },
  { id: 'perfect10', icon: '🎯', label: '10 perfect days', tint: '#F7E3E8', group: 'word', value: (t) => t.perfectDays, target: 10 },
  { id: 'early1', icon: '☕', label: 'Before 8am', tint: '#F3E4DC', group: 'word', value: (t) => t.earlyDays, target: 1 },
  { id: 'nightBefore7', icon: '🦉', label: 'Night-before planner', tint: '#E6ECF6', group: 'word', value: (t) => t.plannedAheadRun, target: 7 },
  { id: 'perfectWeek', icon: '🌈', label: 'Perfect week', tint: '#E6EFDF', group: 'word', value: (t) => t.perfectRun, target: 7 },

  // Habits
  { id: 'check100', icon: '💯', label: '100 check-ins', tint: '#F6ECD8', group: 'habits', value: (t) => t.checkIns, target: 100 },
  { id: 'check500', icon: '🌳', label: '500 check-ins', tint: '#E3EEE6', group: 'habits', value: (t) => t.checkIns, target: 500 },
  { id: 'habit7', icon: '🌿', label: 'A habit 7 days running', tint: '#E1EEE7', group: 'habits', value: (t) => t.bestHabitRun, target: 7 },
  { id: 'habit21', icon: '🪴', label: 'A habit 21 days running', tint: '#E3EEE6', group: 'habits', value: (t) => t.bestHabitRun, target: 21 },
  { id: 'habit66', icon: '🌲', label: 'A habit 66 days running', tint: '#DFEBE2', group: 'habits', value: (t) => t.bestHabitRun, target: 66 },
  { id: 'habits3', icon: '🎒', label: '3 habits in one day', tint: '#EAE6F8', group: 'habits', value: (t) => t.mostHabitsInDay, target: 3 },

  // Focus
  { id: 'focus10h', icon: '🧠', label: '10 hours focused', tint: '#E0EEF6', group: 'focus', value: (t) => t.focusMin, target: 600 },
  { id: 'focus50h', icon: '🚀', label: '50 hours focused', tint: '#EAE6F8', group: 'focus', value: (t) => t.focusMin, target: 3000 },
  { id: 'focus100h', icon: '🌌', label: '100 hours focused', tint: '#E3E7FB', group: 'focus', value: (t) => t.focusMin, target: 6000 },
  { id: 'deep60', icon: '🎧', label: 'An hour in one go', tint: '#E6ECF6', group: 'focus', value: (t) => t.longestFocus, target: 60 },
  { id: 'focusDays7', icon: '🧘', label: 'Focused on 7 days', tint: '#E1EEE7', group: 'focus', value: (t) => t.focusDays, target: 7 },
  { id: 'focusDone10', icon: '🔒', label: '10 sessions seen through', tint: '#EDE7F7', group: 'focus', value: (t) => t.focusFinished, target: 10 },

  // Goals and reminders
  { id: 'goal1', icon: '🏁', label: 'First goal reached', tint: '#E6EFDF', group: 'goals', value: (t) => t.goalsDone, target: 1 },
  { id: 'goal5', icon: '🥇', label: '5 goals reached', tint: '#F6ECD8', group: 'goals', value: (t) => t.goalsDone, target: 5 },
  { id: 'steps25', icon: '🪜', label: '25 goal steps', tint: '#EEE9DF', group: 'goals', value: (t) => t.goalSteps, target: 25 },
  { id: 'rem25', icon: '🔔', label: '25 reminders done', tint: '#F7E3E8', group: 'goals', value: (t) => t.remindersDone, target: 25 },
  { id: 'rem100', icon: '📬', label: '100 reminders done', tint: '#F3E4DC', group: 'goals', value: (t) => t.remindersDone, target: 100 },

  // Bouncing back
  { id: 'finally1', icon: '🥊', label: 'Finally did it', tint: '#F7E3E8', group: 'back', value: (t) => t.finallyDone, target: 1 },
  { id: 'owned1', icon: '🙋', label: 'Owned up to a miss', tint: '#F3E4DC', group: 'back', value: (t) => t.missesOwned, target: 1 },
  { id: 'bounce1', icon: '🔁', label: 'Never missed twice', tint: '#E0EEF6', group: 'back', value: (t) => t.bounceBacks, target: 1 },
  { id: 'bounce10', icon: '🛡️', label: 'Bounced back 10 times', tint: '#E6ECF6', group: 'back', value: (t) => t.bounceBacks, target: 10 },
  { id: 'comeback', icon: '🌅', label: 'Came back after time away', tint: '#FBE7DD', group: 'back', value: (t) => t.comebacks, target: 1 },
  { id: 'freshStart', icon: '🎆', label: 'Fresh start', tint: '#EAE6F8', group: 'back', value: (t) => t.newYearDays, target: 1 },
];


export const MILESTONE_COUNT = M.length;

function build(t: Totals): Milestone[] {
  return M.map((m) => {
    const v = m.value(t);
    return { id: m.id, icon: m.icon, label: m.label, tint: m.tint, group: m.group, special: m.special, done: v >= m.target, progress: Math.max(0, Math.min(1, v / m.target)) };
  });
}

/** Earned first, then the closest ones still to go (the Profile row). */
export function milestones(t: Totals): Milestone[] {
  const all = build(t);
  return [...all.filter((m) => m.done), ...all.filter((m) => !m.done).sort((a, b) => b.progress - a.progress)];
}

/** In their groups, in order (the "All milestones" page). */
export function milestonesByGroup(t: Totals): { id: MilestoneGroup; label: string; items: Milestone[] }[] {
  const all = build(t);
  return GROUPS.map((g) => ({ ...g, items: all.filter((m) => m.group === g.id) }));
}

const list = (v: unknown): DayKey[] => (Array.isArray(v) ? v.filter((d): d is DayKey => typeof d === 'string') : []);

/** Longest run of consecutive days in a list of day keys. */
function longestRun(days: Iterable<DayKey>): number {
  const set = new Set(days);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue; // not the start of a run
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

/** Everything the milestones count, worked out from what's saved. */
export function computeTotals(x: {
  tasks: Task[];
  habits: Habit[];
  sessions: FocusSession[];
  reminders: ReminderItem[];
  goals: Goal[];
  stats: Pick<Stats, 'activeDays' | 'plannedDays' | 'earlyDays' | 'plannedAheadDays' | 'promiseDay'>;
  bestStreak: number;
}): Totals {
  const focus = x.sessions.filter((s) => s.mode === 'focus' && !s.deletedAt);

  // Per day: plans done and plans missed.
  const doneOn = new Map<DayKey, number>();
  const missedOn = new Set<DayKey>();
  let missesOwned = 0;
  let finallyDone = 0;
  for (const t of x.tasks) {
    if (t.deletedAt) continue;
    if (t.repeat === 'none' && (t.pushedBack ?? 0) >= 3 && t.completedDates.length) finallyDone++;
    for (const d of t.completedDates) doneOn.set(d, (doneOn.get(d) ?? 0) + 1);
    for (const d of t.missedDates ?? []) missedOn.add(d);
    missesOwned += t.missedDates?.length ?? 0;
  }
  const perfect: DayKey[] = [];
  for (const [d, n] of doneOn) if (n >= 3 && !missedOn.has(d)) perfect.push(d);

  // Habits: longest daily run on one habit, most habits checked in one day.
  const habitsOn = new Map<DayKey, number>();
  let bestHabitRun = 0;
  for (const h of x.habits) {
    if (h.deletedAt) continue;
    for (const d of new Set(h.history)) habitsOn.set(d, (habitsOn.get(d) ?? 0) + 1);
    if (h.frequency === 'daily') bestHabitRun = Math.max(bestHabitRun, longestRun(h.history));
  }

  // Gaps between the days you showed up: one day missed then back = a bounce back;
  // three or more = a comeback.
  const active = [...new Set(x.stats.activeDays)].sort();
  let bounceBacks = 0;
  let comebacks = 0;
  for (let i = 1; i < active.length; i++) {
    const prev = active[i - 1];
    if (addDays(prev, 2) === active[i]) bounceBacks++;
    else if (active[i] > addDays(prev, 3)) comebacks++;
  }

  return {
    plansDone: [...doneOn.values()].reduce((a, b) => a + b, 0),
    checkIns: x.habits.filter((h) => !h.deletedAt).reduce((sum, h) => sum + h.history.length, 0),
    focusMin: focus.reduce((m, s) => m + s.minutes, 0),
    remindersDone: x.reminders.filter((r) => r.done && !r.deletedAt).length,
    bestStreak: x.bestStreak,
    goalsDone: x.goals.filter((g) => g.completedAt && !g.deletedAt).length,
    activeDays: active.length,
    plannedDays: new Set(x.stats.plannedDays).size,
    goalSteps: x.goals.filter((g) => !g.deletedAt).reduce((n, g) => n + g.steps.filter((s) => s.doneAt).length, 0),
    longestFocus: focus.reduce((m, s) => Math.max(m, s.minutes), 0),
    focusDays: new Set(focus.filter((s) => s.minutes > 0).map((s) => s.day)).size,
    focusFinished: focus.filter((s) => s.completed).length,
    perfectDays: perfect.length,
    perfectRun: longestRun(perfect),
    newYearDays: active.filter((d) => d.endsWith('-01-01')).length,
    finallyDone,
    earlyDays: list(x.stats.earlyDays).length,
    plannedAheadRun: longestRun(list(x.stats.plannedAheadDays)),
    keptPromise: x.stats.promiseDay && active.some((d) => d >= addDays(x.stats.promiseDay!, 30)) ? 1 : 0,
    missesOwned,
    bestHabitRun,
    mostHabitsInDay: Math.max(0, ...habitsOn.values()),
    bounceBacks,
    comebacks,
  };
}
