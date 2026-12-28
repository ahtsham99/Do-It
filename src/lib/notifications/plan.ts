import { planCountdownAlerts } from '@/features/countdowns/alerts';
import { isDueToday } from '@/features/habits/logic';
import { chaseLine, headed, pick, titleFor } from '@/features/nudges/messages';
import { t, tn } from '@/lib/i18n';
import { isClosed, isOpen, occurrencesOn, occursOn } from '@/features/tasks/logic';
import { addDays, combine, diffDays, formatTime, fromKey, toKey, type DayKey } from '@/lib/dates';
import { currentStreak, hasStreakGrace } from '@/store/actions/stats';
import { formatTimeRange } from '@/lib/timeRange';
import type { AppState } from '@/store/types';

import { about, badgeAt, type Arrival } from './badge';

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
  /** A big picture shown with the notification (iOS), from assets/images. */
  image?: 'planTomorrow' | 'planToday' | 'nudge';
  /** Accent colour of the notification (Android). */
  color?: string;
  /** Small line under the title (iOS). */
  subtitle?: string;
  /** Tapping it opens Today on this day. */
  day?: DayKey;
  /** The number on the app's icon once it has come in (see badge.ts). */
  badge?: number;
}

export type NotificationTarget = { kind: 'task'; id: string; day: DayKey } | { kind: 'reminder'; id: string };

/**
 * Relentless follow-ups, in minutes after the start, when it's ignored. Two is
 * enough to be firm without nagging (people switch nagging apps off). "I'm on
 * it" stops them.
 */
export const CHASE_STEPS = [10, 30];
/** Wake-up mode (reminders before WAKE_BEFORE): three quick ones to get you up. */
export const WAKE_STEPS = [2, 5, 10];
export const WAKE_BEFORE = 8; // hour
/** Follow-ups are only planned this far ahead, so the 64 slots go to what's soon. */
const CHASE_HORIZON = 36 * 60 * 60_000;

/** Was "I'm on it" tapped for the ping at `base` (from a little before it, up to a day after)? */
function startedOn(startedAt: number | null | undefined, base: Date) {
  return !!startedAt && startedAt >= base.getTime() - 3 * 60 * 60_000 && startedAt <= base.getTime() + 24 * 60 * 60_000;
}

/** "2 plans today, 2 overdue." */
function summary(planned: number, overdue: number) {
  if (planned && overdue) return t('{planned} today, {overdue} overdue.', { planned: tn(planned, '{n} plan', '{n} plans'), overdue });
  if (planned) return tn(planned, '{n} plan today.', '{n} plans today.');
  if (overdue) return t('{n} overdue.', { n: overdue });
  return '';
}

/**
 * Which day a "plan tomorrow" nudge at `time` on `day` is about. Late-night
 * times after midnight (before 5 AM) are still "tonight", so they're about the
 * day that's just starting.
 */
export function planTomorrowFor(day: DayKey, time: string): DayKey {
  return time < '05:00' ? day : addDays(day, 1);
}

/**
 * The night nudge: one plain line, the same every night and in every tone, so
 * it reads at a glance. (The plan count isn't shown: it's worked out when the
 * app last ran and would be stale by the evening.)
 */
function planTomorrowNudge(at: Date, target: DayKey): PlannedNotification {
  return {
    id: `plan-tomorrow-${target}`,
    date: at,
    title: `🌙 ${t('Plan tomorrow')}`,
    body: t('Remember to plan your day for tomorrow.'),
    url: '/',
    day: target,
    image: 'planTomorrow',
  };
}

/** How many items the morning notifications list by name. */
export const BRIEF_ITEMS = 4;

/** "• first", "• second", "…and 2 more". */
function bullets(lines: string[]) {
  const shown = lines.slice(0, BRIEF_ITEMS).map((l) => `• ${l}`);
  if (lines.length > BRIEF_ITEMS) shown.push(t('…and {n} more', { n: lines.length - BRIEF_ITEMS }));
  return shown;
}

/**
 * "☀️ Good morning, Sham": the day's open plans, by name, so the day starts
 * with the app. Null when nothing is planned (the plan-your-day nudge goes instead).
 */
export function morningBriefing(state: AppState, at: Date, day: DayKey, planned: ReturnType<typeof occurrencesOn>): PlannedNotification | null {
  const { tone, name, use24h } = state.settings;
  const open = planned.filter(isOpen);
  if (!open.length) return null;
  const who = name?.trim();
  const lines = open.map((o) => (o.task.time ? `${formatTime(o.task.time, use24h)}  ${o.task.title}` : o.task.title));
  return {
    id: `plan-${day}`,
    date: at,
    title: `☀️ ${who ? t('Good morning, {name}', { name: who }) : t('Good morning')}`,
    subtitle: t('Today: {things}', { things: tn(open.length, '{n} plan', '{n} plans') }),
    body: [...bullets(lines), pick('morningBrief', tone, day)].join('\n'),
    url: '/',
    day,
    image: 'planToday',
  };
}

/**
 * A smaller, separate note a minute after the briefing: the things to remember
 * (Reminders tab) that are due that day. Null when there are none.
 */
export function morningReminders(state: AppState, at: Date, day: DayKey): PlannedNotification | null {
  const due = state.reminders
    .filter((r) => !r.deletedAt && !r.done && r.remindAt && toKey(new Date(r.remindAt)) === day)
    .sort((a, b) => (a.remindAt ?? 0) - (b.remindAt ?? 0));
  if (!due.length) return null;
  return {
    id: `reminders-${day}`,
    date: new Date(at.getTime() + 60_000),
    title: `📝 ${t('Today’s reminders')}`,
    body: bullets(due.map((r) => r.title)).join('\n'),
    url: '/reminders',
    color: '#EF8A38',
  };
}

/** iOS keeps at most 64 pending local notifications; a few spare for safety. */
const MAX = 60;

/**
 * Always scheduled, whatever else is going on: the nightly "plan tomorrow"
 * nudge and a running timer. Without this, a busy week of plan reminders and
 * Relentless follow-ups filled every slot first (they come earlier in time),
 * and the night nudge silently dropped off.
 */
const essential = (n: PlannedNotification) => n.id.startsWith('plan-tomorrow-') || n.id === 'timer';

/**
 * Pure function: decides which local notifications should exist for the next
 * week. Platform code brings the pending ones in line with this list.
 * `unread`: what had already come in and hasn't been seen (the app isn't open).
 */
export function planNotifications(state: AppState, now = new Date(), unread: Arrival[] = []): PlannedNotification[] {
  const { settings, tasks: all, stats } = state;
  const tasks = all.filter((t) => !t.deletedAt);
  const habits = state.habits.filter((h) => !h.deletedAt && !h.archived);
  const today = toKey(now);
  const tone = settings.tone;
  const name = settings.name;
  const out: PlannedNotification[] = [];
  const relentless = tone === 'savage';
  const streakNow = currentStreak(stats.activeDays, today, hasStreakGrace(settings.plan));
  /** Relentless: a line about the streak on the first ping. */
  const stake = (body: string) => (relentless && streakNow >= 2 ? `${body} ${t('🔥 {n}-day streak on the line.', { n: streakNow })}` : body);

  /**
   * Relentless: keep coming back after `base` until it's done (rescheduling
   * drops these as soon as it's ticked or snoozed). Early ones use wake-up mode.
   */
  const chase = (key: string, base: Date, title: string, target: NotificationTarget, url: string, startedAt?: number | null, endsAt?: Date) => {
    if (!relentless) return;
    const inHorizon = (at: Date) => at > now && at.getTime() <= now.getTime() + CHASE_HORIZON;
    if (startedOn(startedAt, base)) {
      // "I'm on it": no more chasing, just one check when the plan's time is up.
      if (endsAt && inHorizon(endsAt)) out.push({ id: `${key}-end`, date: endsAt, title: `✅ ${title}`, body: t('Time’s up. Done? Tick it off.'), url, target });
      return;
    }
    const wake = base.getHours() < WAKE_BEFORE;
    const steps = wake ? WAKE_STEPS : CHASE_STEPS;
    steps.forEach((min, level) => {
      const at = new Date(base.getTime() + min * 60_000);
      if (!inHorizon(at)) return;
      out.push({
        id: `${key}-chase-${min}`,
        date: at,
        title: `${wake ? '⏰' : '⏳'} ${title}`,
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
    for (let d = 1; d <= 14; d++) n += occurrencesOn(tasks, addDays(today, -d)).filter((o) => isOpen(o) && o.task.repeat === 'none').length;
    return n;
  })();

  for (let i = 0; i < 7; i++) {
    const day = addDays(today, i);
    const planned = occurrencesOn(tasks, day);

    // Morning: a big "Good morning" briefing with the day's plans and reminders,
    // or, when nothing's planned yet, a nudge to plan the day. Never both: they
    // share an id, so the second would replace the first.
    const morning = combine(day, settings.dailyPromptTime);
    const brief = settings.morningPlanOn !== false && morning > now ? morningBriefing(state, morning, day, planned) : null;
    if (brief) out.push(brief);
    const rems = settings.morningPlanOn !== false && morning > now ? morningReminders(state, morning, day) : null;
    if (rems) out.push(rems);
    else if (!brief && settings.morningPlanOn !== false && morning > now && !(i === 0 && stats.plannedDays.includes(day))) {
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
      const openPlans = planned.filter(isOpen).length;
      const openHabits = i === 0 ? habits.filter((h) => isDueToday(h, day, settings.weekStartsOn)).length : 0;
      const left = openPlans + openHabits;
      if (i === 0 && left > 0) {
        const body = left <= 3 ? tn(left, 'You’re {n} task from a perfect day.', 'You’re {n} tasks from a perfect day.') : pick('unfinished', tone, day);
        out.push({ id: `evening-${day}`, date: evening, title: titleFor('evening', tone, { n: left }), body, url: '/' });
      }
      // The night "plan tomorrow" nudge already covers the quiet-evening review.
      else if (!settings.planTomorrowOn) out.push({ id: `evening-${day}`, date: evening, title: titleFor('review', tone, { name }), body: pick('eveningReview', tone, day), url: '/' });
    }

    // Night: plan your day for tomorrow (big, with a picture).
    if (settings.planTomorrowOn) {
      const at = combine(day, settings.planTomorrowTime);
      if (at > now) out.push(planTomorrowNudge(at, planTomorrowFor(day, settings.planTomorrowTime)));
    }
  }

  // Streak at risk: an hour before bedtime-ish, if you haven't shown up today.
  const streak = streakNow;
  if (streak >= 2 && !stats.activeDays.includes(today)) {
    const at = combine(today, '21:30');
    // Changes day by day: the count line, or one of the streak lines.
    const body =
      fromKey(today).getDate() % 2
        ? tn(streak, '{n} day in a row. That’s discipline. Don’t break it today.', '{n} days in a row. That’s discipline. Don’t break it today.')
        : pick('streakRisk', tone, today);
    if (at > now) out.push({ id: `streak-${today}`, date: at, title: titleFor('streak', tone, { streak }), body, url: '/' });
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
    chase(`rem-${r.id}`, new Date(at), r.title, target, url, r.startedAt);
    if (at <= now.getTime()) continue;
    out.push({ id: `rem-${r.id}`, date: new Date(at), title: r.title, body: stake(pick('remindAsked', settings.tone, r.id)), url, target, urgent: relentless, image: 'nudge' });
  }

  // Snoozed plan items.
  for (const task of tasks) {
    if (task.snoozedUntil && task.snoozedUntil > now.getTime()) {
      const target: NotificationTarget = { kind: 'task', id: task.id, day: today };
      const url = `/task?id=${task.id}`;
      out.push({ id: `snooze-${task.id}`, date: new Date(task.snoozedUntil), title: task.title, body: pick('remindAgain', settings.tone, task.id), url, target, urgent: relentless, image: 'nudge' });
      chase(`snooze-${task.id}`, new Date(task.snoozedUntil), task.title, target, url, task.startedAt);
    }
  }

  // Task reminders over the next 14 days.
  for (let i = 0; i < 14 && out.length < MAX; i++) {
    const day = addDays(today, i);
    for (const task of tasks) {
      if (task.reminder == null || !occursOn(task, day) || isClosed(task, day)) continue;
      const at = new Date(combine(day, task.time ?? '09:00').getTime() - task.reminder * 60_000);
      if (task.snoozedUntil && i === 0 && task.snoozedUntil > now.getTime()) continue;
      const target: NotificationTarget = { kind: 'task', id: task.id, day };
      const url = `/task?id=${task.id}&day=${day}`;
      // Timed plans get chased from their start time (even if the first ping has passed).
      if (task.time) {
        const start = combine(day, task.time);
        const end = task.duration ? new Date(start.getTime() + task.duration * 60_000) : undefined;
        chase(`task-${task.id}-${day}`, start, task.title, target, url, task.startedAt, end);
      }
      if (at <= now) continue;
      const line = task.time
        ? task.reminder === 0
          ? stake(pick('remindNow', settings.tone, `${task.id}:${day}`))
          : settings.tone === 'savage'
            ? `${t('At {time}.', { time: formatTime(task.time, settings.use24h) })} ${pick('remindSoon', settings.tone, task.id)}`
            : t('Coming up at {time}.', { time: formatTimeRange(task.time, task.duration, settings.use24h) })
        : pick('remindToday', settings.tone, task.id);
      out.push({
        id: `task-${task.id}-${day}`,
        date: at,
        // "It’s time for:" on top, then the plan's name.
        ...headed(task.title, line),
        url,
        target,
        // Breaks through Focus only when it's time to start, not for heads-ups or untimed plans.
        urgent: relentless && !!task.time && task.reminder === 0,
        image: 'nudge',
      });
      if (out.length >= MAX) break;
    }
  }

  const byTime = (a: PlannedNotification, b: PlannedNotification) => a.date.getTime() - b.date.getTime();
  out.sort(byTime);
  const must = out.filter(essential).slice(0, MAX);
  const rest = out.filter((n) => !essential(n)).slice(0, MAX - must.length);
  const list = [...must, ...rest].sort(byTime);
  // iOS puts a notification's number on the icon as it is, so each one has to know how many will be waiting by then.
  const arrivals = [...unread, ...list.map((n) => ({ about: about(n.id, n.target), at: n.date.getTime() }))];
  // One-off plans from before today can't be due again, and there can be years of them.
  const ahead = { tasks: tasks.filter((x) => x.repeat !== 'none' || x.date >= today), reminders: state.reminders };
  return list.map((n) => ({ ...n, badge: badgeAt(ahead, n.date, arrivals) }));
}
