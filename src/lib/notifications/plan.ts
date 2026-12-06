import { planCountdownAlerts } from '@/features/countdowns/alerts';
import { isDueToday } from '@/features/habits/logic';
import { chaseLine, pick, titleFor } from '@/features/nudges/messages';
import { t, tn } from '@/lib/i18n';
import { isDone, occurrencesOn, occursOn } from '@/features/tasks/logic';
import { addDays, combine, diffDays, formatTime, fromKey, todayKey, type DayKey } from '@/lib/dates';
import { currentStreak } from '@/store/actions/stats';
import { formatTimeRange } from '@/lib/timeRange';
import type { AppState } from '@/store/types';

export interface PlannedNotification {
  id: string;
  date: Date;
  title: string;
  body: string;
  url?: string;
  /** What the Done / Snooze buttons on this notification act on. */
  target?: NotificationTarget;
  /** Relentless: breaks through Focus (time sensitive) and plays the loud sound. */
  urgent?: boolean;
}

export type NotificationTarget = { kind: 'task'; id: string; day: DayKey } | { kind: 'reminder'; id: string };

/** Relentless follow-ups, in minutes after the reminder, when it's ignored. */
export const CHASE_STEPS = [5, 10, 20, 40, 60];
/** Wake-up mode (reminders before WAKE_BEFORE): every 2 minutes, then wider. */
export const WAKE_STEPS = [2, 4, 6, 8, 10, 15, 20, 30];
export const WAKE_BEFORE = 8; // hour
/** Follow-ups are only planned this far ahead, so the 64 slots go to what's soon. */
const CHASE_HORIZON = 36 * 60 * 60_000;

/** "2 plans today, 2 overdue." */
function summary(planned: number, overdue: number) {
  if (planned && overdue) return t('{planned} today, {overdue} overdue.', { planned: tn(planned, '{n} plan', '{n} plans'), overdue });
  if (planned) return tn(planned, '{n} plan today.', '{n} plans today.');
  if (overdue) return t('{n} overdue.', { n: overdue });
  return '';
}

const MAX = 60; // timer and snoozes are added first so they always fit // iOS keeps at most 64 pending local notifications.

/**
 * Pure function: decides which local notifications should exist for the next
 * week. Platform code just cancels everything and schedules this list.
 */
export function planNotifications(state: AppState, now = new Date()): PlannedNotification[] {
  const { settings, tasks: all, stats } = state;
  const tasks = all.filter((t) => !t.deletedAt);
  const habits = state.habits.filter((h) => !h.deletedAt && !h.archived);
  const today = todayKey();
  const tone = settings.tone;
  const name = settings.name;
  const out: PlannedNotification[] = [];
  const relentless = tone === 'savage';
  const streakNow = currentStreak(stats.activeDays, today);
  /** Relentless: a line about the streak on the first ping. */
  const stake = (body: string) => (relentless && streakNow >= 2 ? `${body} ${t('🔥 {n}-day streak on the line.', { n: streakNow })}` : body);

  /**
   * Relentless: keep coming back after `base` until it's done (rescheduling
   * drops these as soon as it's ticked or snoozed). Early ones use wake-up mode.
   */
  const chase = (key: string, base: Date, title: string, target: NotificationTarget, url: string) => {
    if (!relentless) return;
    const wake = base.getHours() < WAKE_BEFORE;
    const steps = wake ? WAKE_STEPS : CHASE_STEPS;
    steps.forEach((min, i) => {
      const at = new Date(base.getTime() + min * 60_000);
      if (at <= now || at.getTime() > now.getTime() + CHASE_HORIZON) return;
      const level = Math.floor((i * 4) / steps.length);
      out.push({
        id: `${key}-chase-${min}`,
        date: at,
        title: `‼️ ${t('{title} · {n} min late', { title, n: min })}`,
        body: chaseLine(wake ? 'wake' : 'chase', level, key),
        url,
        target,
        urgent: true,
      });
    });
  };
  // Overdue: plans from before today that are still open (shown in today's morning title).
  const overdue = (() => {
    let n = 0;
    for (let d = 1; d <= 14; d++) n += occurrencesOn(tasks, addDays(today, -d)).filter((o) => !o.done && o.task.repeat === 'none').length;
    return n;
  })();

  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    const planned = occurrencesOn(tasks, day);

    // Morning: plan your day.
    const morning = combine(day, settings.dailyPromptTime);
    if (morning > now && !(i === 0 && stats.plannedDays.includes(day))) {
      out.push({
        id: `plan-${day}`,
        date: morning,
        title: titleFor('plan', tone, { name }),
        body: [summary(planned.length, i === 0 ? overdue : 0), pick(i === 0 && overdue ? 'overdue' : 'planPrompt', tone, day)].filter(Boolean).join(' '),
        url: '/',
      });
    }

    // Evening: what's left (plans and habits), or a quick review.
    const evening = combine(day, settings.eveningCheckTime);
    if (evening > now) {
      const openPlans = planned.filter((o) => !o.done).length;
      const openHabits = i === 0 ? habits.filter((h) => isDueToday(h, day, settings.weekStartsOn)).length : 0;
      const left = openPlans + openHabits;
      out.push(
        i === 0 && left > 0
          ? { id: `evening-${day}`, date: evening, title: titleFor('evening', tone, { n: left }), body: pick('unfinished', tone, day), url: '/' }
          : { id: `evening-${day}`, date: evening, title: titleFor('review', tone, { name }), body: pick('eveningReview', tone, day), url: '/' },
      );
    }
  }

  // Streak at risk: an hour before bedtime-ish, if you haven't shown up today.
  const streak = streakNow;
  if (streak >= 2 && !stats.activeDays.includes(today)) {
    const at = combine(today, '21:30');
    if (at > now) out.push({ id: `streak-${today}`, date: at, title: titleFor('streak', tone, { streak }), body: pick('streakRisk', tone, today), url: '/' });
  }

  // The focus timer, if one is running.
  const { timer } = state;
  // A stopwatch has no end to announce (its end time is only a safety cap).
  if (timer.status === 'running' && !timer.countUp && timer.endsAt && timer.endsAt > now.getTime()) {
    out.push({
      id: 'timer',
      date: new Date(timer.endsAt),
      title: timer.mode === 'focus' ? t('Focus session complete') : t('Break’s over'),
      body:
        timer.mode === 'focus'
          ? `${timer.label ? `${timer.label} · ` : ''}${pick('focusDone', settings.tone, timer.endsAt)}`
          : pick('breakDone', settings.tone, timer.endsAt),
      url: '/focus',
    });
  }

  // Countdowns with an alert (on the day, or some days before).
  out.push(...planCountdownAlerts(state, now));

  // Goals: a weekly check-in on the first day of the week, and a nudge the day before a target date.
  const goals = state.goals.filter((g) => !g.deletedAt && !g.completedAt);
  if (goals.length) {
    for (let i = 0; i < 7; i++) {
      const day = addDays(today, i);
      if (fromKey(day).getDay() !== settings.weekStartsOn) continue;
      const at = combine(day, settings.dailyPromptTime);
      at.setMinutes(at.getMinutes() + 5);
      if (at <= now) continue;
      const g = goals[0];
      const next = g.kind === 'steps' ? g.steps.find((s) => !s.doneAt)?.title : null;
      out.push({
        id: `goals-${day}`,
        date: at,
        title: t('This week: {goal}', { goal: g.title }),
        body: next ? t('Next small step: {step}.', { step: next }) : pick('goalWeek', settings.tone, day),
        url: `/goal?id=${g.id}`,
      });
    }
    for (const g of goals) {
      if (!g.targetDate) continue;
      const at = combine(addDays(g.targetDate, -1), settings.dailyPromptTime);
      if (at > now && diffDays(today, g.targetDate) <= 14) {
        out.push({ id: `goal-due-${g.id}`, date: at, title: t('Tomorrow: {goal}', { goal: g.title }), body: pick('goalDue', settings.tone, g.id), url: `/goal?id=${g.id}` });
      }
    }
  }

  // Things to remember (Reminders tab) with an alert time.
  for (const r of state.reminders) {
    if (r.deletedAt || r.done) continue;
    const at = r.snoozedUntil && r.snoozedUntil > now.getTime() ? r.snoozedUntil : r.remindAt;
    if (!at) continue;
    const target: NotificationTarget = { kind: 'reminder', id: r.id };
    const url = `/reminder?id=${r.id}`;
    chase(`rem-${r.id}`, new Date(at), r.title, target, url);
    if (at <= now.getTime()) continue;
    out.push({ id: `rem-${r.id}`, date: new Date(at), title: r.title, body: stake(pick('remindAsked', settings.tone, r.id)), url, target, urgent: relentless });
  }

  // Snoozed plan items.
  for (const task of tasks) {
    if (task.snoozedUntil && task.snoozedUntil > now.getTime()) {
      const target: NotificationTarget = { kind: 'task', id: task.id, day: today };
      const url = `/task?id=${task.id}`;
      out.push({ id: `snooze-${task.id}`, date: new Date(task.snoozedUntil), title: task.title, body: pick('remindAgain', settings.tone, task.id), url, target, urgent: relentless });
      chase(`snooze-${task.id}`, new Date(task.snoozedUntil), task.title, target, url);
    }
  }

  // Task reminders over the next 14 days.
  for (let i = 0; i < 14 && out.length < MAX; i++) {
    const day = addDays(today, i);
    for (const task of tasks) {
      if (task.reminder == null || !occursOn(task, day) || isDone(task, day)) continue;
      const at = new Date(combine(day, task.time ?? '09:00').getTime() - task.reminder * 60_000);
      if (task.snoozedUntil && i === 0 && task.snoozedUntil > now.getTime()) continue;
      const target: NotificationTarget = { kind: 'task', id: task.id, day };
      const url = `/task?id=${task.id}&day=${day}`;
      // Timed plans get chased from their start time (even if the first ping has passed).
      if (task.time) chase(`task-${task.id}-${day}`, combine(day, task.time), task.title, target, url);
      if (at <= now) continue;
      out.push({
        id: `task-${task.id}-${day}`,
        date: at,
        title: task.title,
        body: task.time
          ? task.reminder === 0
            ? stake(pick('remindNow', settings.tone, `${task.id}:${day}`))
            : settings.tone === 'savage'
              ? `${t('At {time}.', { time: formatTime(task.time, settings.use24h) })} ${pick('remindSoon', settings.tone, task.id)}`
              : t('Coming up at {time}.', { time: formatTimeRange(task.time, task.duration, settings.use24h) })
          : pick('remindToday', settings.tone, task.id),
        url,
        target,
        urgent: relentless,
      });
      if (out.length >= MAX) break;
    }
  }

  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, MAX);
}
