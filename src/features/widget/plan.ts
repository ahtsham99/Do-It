import { daysUntil, isUpcoming, sortCountdowns } from '@/features/countdowns/logic';
import { isDueToday } from '@/features/habits/logic';
import { checkProgress, noteLabel, sortNotes } from '@/features/notes/logic';
import { isOpen, occurrencesOn } from '@/features/tasks/logic';
import { addDays, combine, formatDay, formatTime, startOfWeek, weekdayLetters, type DayKey } from '@/lib/dates';
import { formatTimeRange } from '@/lib/timeRange';
import { t, tn } from '@/lib/i18n';
import { countFor } from '@/store/actions/habits';
import { currentStreak, hasStreakGrace } from '@/store/actions/stats';
import type { AppState, Habit } from '@/store/types';
import { DEFAULT_ITEM_COLOR, itemColor, textOn } from '@/theme/colors';

import type { WidgetTheme } from './theme';
import { widgetIcon, type WidgetArt } from './widgetIcon';

/*
 * What the home-screen widgets show. Plain data only: widgets run in their own
 * tiny runtime and can't call app code, so every string is translated here.
 */

export type WidgetItemKind = 'task' | 'habit' | 'reminder';

/** One tappable row. `count`/`target` are for habits done several times a day. */
export interface WidgetItem {
  id: string;
  k: WidgetItemKind;
  day: DayKey;
  title: string;
  /** Time, or a short note such as "2/8". */
  sub: string;
  /** What to draw before the title, as in CountdownWidgetProps. All '' when it has no icon. */
  icon: string;
  symbol: string;
  art: string;
  done: boolean;
  count: number;
  target: number;
}

/**
 * A tap made on a widget while the app was closed. It says what the item
 * should be (not "toggle"), so applying it twice is harmless.
 */
export interface WidgetAction {
  k: WidgetItemKind;
  id: string;
  day: DayKey;
  done: boolean;
  count: number;
  /** When it was tapped (epoch ms). */
  at: number;
}

/** The app's colours and font (theme.ts). Added by sync just before the widgets redraw. */
interface Themed {
  theme?: WidgetTheme | null;
}

interface Tappable extends Themed {
  items: WidgetItem[];
  /** Taps waiting for the app to pick them up. */
  queue: WidgetAction[];
  /** Which page of rows the widget shows (its up/down arrows change it). */
  page?: number;
}

export interface TodayWidgetProps extends Tappable {
  day: string;
  left: number;
  /** headlines[n] = the headline when n things are left. */
  headlines: string[];
  empty: string;
  /** "{n} more", with {n} left in for the widget to fill. */
  moreLabel: string;
  streak: string;
  /** Short "{n} left" for the Lock Screen. */
  leftShort: string[];
  /** "done", under the Lock Screen ring. */
  doneLabel: string;
}

export interface HabitsWidgetProps extends Tappable {
  title: string;
  empty: string;
  /** "{done}/{total}" style progress, filled in by the widget. */
  total: number;
  streak: string;
}

export interface RemindersWidgetProps extends Tappable {
  title: string;
  empty: string;
  moreLabel: string;
  open: number;
  /** "New reminder", on the Lock Screen pieces that open a new one. */
  newLabel: string;
  /** One word under the round Lock Screen button. */
  short: string;
}

/** Lock Screen "Add a plan": one tap opens a new plan for today, keyboard up. */
export interface AddPlanWidgetProps extends Themed {
  label: string;
  /** One word under the round Lock Screen button. */
  short: string;
  /** Plans still open today. */
  left: number;
  /** What's left today, e.g. "3 left" or "Nothing planned". */
  line: string;
  /** The next open plan, with its time if it has one. */
  next: string;
}

export interface FocusWidgetProps extends Themed {
  status: 'idle' | 'running' | 'paused';
  /** Epoch ms the running timer ends, or 0. */
  endsAt: number;
  /** Epoch ms the running timer started, or 0. */
  startedAt: number;
  /** Stopwatch: the clock counts up from startedAt instead of down to endsAt. */
  countsUp?: boolean;
  title: string;
  label: string;
  /** Remaining time when paused, e.g. "12 min". */
  pausedLabel: string;
  presets: { minutes: number; label: string }[];
  defaultMinutes: number;
  tapToStart: string;
}

/** A note on the Notes widget: tapping it opens that note. */
export interface NoteWidgetRow {
  id: string;
  title: string;
  /** Checklist progress such as "2/5", or empty. */
  sub: string;
  pinned: boolean;
}

export interface NotesWidgetProps extends Themed {
  title: string;
  /** The big "write something" button. */
  newLabel: string;
  /** One word under the round Lock Screen button. */
  short: string;
  /** Small text under it on the small widget. */
  hint: string;
  count: number;
  notes: NoteWidgetRow[];
}

export interface StreakWidgetProps extends Themed {
  title: string;
  streak: number;
  best: string;
  unit: string;
  /** Inline Lock Screen line, e.g. "12-day streak · Best streak 21". */
  line: string;
  /** This week, in week order: 1 = showed up, 0 = didn't, -1 = still ahead (today counts as ahead until done). */
  week: { letter: string; state: 1 | 0 | -1; today: boolean }[];
}

export interface CountdownWidgetProps extends Themed {
  /**
   * `icon` is an emoji; `symbol` is one of Apple's symbols, for the white line icons;
   * `art` is a picture file, for Premium's glossy icons ('' when there isn't one).
   * color/ink by day, colorDark/inkDark at night: the colour picked for it, never the app colour.
   */
  items: { title: string; icon: string; symbol: string; art: string; big: string; small: string; color: string; ink: string; colorDark: string; inkDark: string }[];
  empty: string;
}

/** How many rows a widget keeps in its props; it pages through them 3 (or 8) at a time. */
const MAX_ROWS = 40;

const minutesLabel = (n: number) => t('{n} min', { n });

function habitItem(h: Habit, day: DayKey, art?: WidgetArt): WidgetItem {
  const target = Math.max(1, h.perDay ?? 1);
  const count = countFor(h, day);
  return {
    id: h.id,
    k: 'habit',
    day,
    title: h.name,
    sub: target > 1 ? `${count}/${target}` : '',
    ...widgetIcon(h.icon, art),
    done: h.history.includes(day),
    count,
    target,
  };
}

/** Habits that belong on a day: the ones due, and the ones already done that day. */
function habitsFor(state: AppState, day: DayKey) {
  return state.habits
    .filter((h) => !h.deletedAt && !h.archived)
    .filter((h) => h.history.includes(day) || isDueToday(h, day, state.settings.weekStartsOn))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

function headlinesUpTo(max: number) {
  return Array.from({ length: max + 1 }, (_, n) => (n ? tn(n, '{n} thing left today', '{n} things left today') : t('Done')));
}

function streakLabel(state: AppState, day: DayKey, isToday: boolean) {
  const streak = currentStreak(state.stats.activeDays, isToday ? day : addDays(day, -1), hasStreakGrace(state.settings.plan));
  return streak >= 2 ? t('{n}-day streak', { n: streak }) : '';
}

/** Today: your to-do list. Open plans first (in Today order), then what's already done. */
export function widgetPropsFor(state: AppState, day: DayKey, isToday: boolean, art?: WidgetArt): TodayWidgetProps {
  const { settings } = state;
  const tasks = state.tasks.filter((x) => !x.deletedAt);
  // Missed plans are closed but not done: they leave the widget.
  const all = occurrencesOn(tasks, day).filter((o) => !o.missed);
  const taskItems: WidgetItem[] = all.map((o) => ({
    id: o.task.id,
    k: 'task',
    day,
    title: o.task.title,
    sub: o.task.time ? formatTimeRange(o.task.time, o.task.duration, settings.use24h) : '',
    ...widgetIcon(o.task.icon, art),
    done: o.done,
    count: o.done ? 1 : 0,
    target: 1,
  }));
  // Plans only: habits have their own widget (sham, 2026-12-15).
  const everything = [...taskItems.filter((i) => !i.done), ...taskItems.filter((i) => i.done)];
  const left = everything.filter((i) => !i.done).length;
  return {
    day: formatDay(day, { relative: false }),
    left,
    headlines: headlinesUpTo(everything.length),
    leftShort: Array.from({ length: everything.length + 1 }, (_, n) => (n ? t('{n} left', { n }) : '✓')),
    doneLabel: t('done'),
    items: everything.slice(0, MAX_ROWS),
    moreLabel: t('{n} more', { n: '{n}' }),
    empty: everything.length ? t('All done for today. Enjoy the quiet.') : t('Nothing planned'),
    streak: streakLabel(state, day, isToday),
    queue: [],
  };
}

export function addPlanWidgetProps(state: AppState, day: DayKey): AddPlanWidgetProps {
  const open = occurrencesOn(
    state.tasks.filter((x) => !x.deletedAt),
    day
  ).filter(isOpen);
  // The next timed plan if there is one, else the first in Today order.
  const first = open.filter((o) => o.task.time).sort((a, b) => (a.task.time! < b.task.time! ? -1 : 1))[0] ?? open[0];
  const time = first?.task.time ? formatTime(first.task.time, state.settings.use24h) : '';
  return {
    label: t('Add a plan'),
    short: t('Plan'),
    left: open.length,
    line: open.length ? t('{n} left', { n: open.length }) : t('Nothing planned'),
    next: first ? (time ? `${time} ${first.task.title}` : first.task.title) : '',
  };
}

export function habitsWidgetProps(state: AppState, day: DayKey, isToday: boolean, art?: WidgetArt): HabitsWidgetProps {
  const items = habitsFor(state, day).map((h) => habitItem(h, day, art));
  return {
    title: t('Habits'),
    empty: state.habits.some((h) => !h.deletedAt && !h.archived) ? t('All done for today. Enjoy the quiet.') : t('No habits yet'),
    items: items.slice(0, MAX_ROWS),
    total: items.length,
    streak: streakLabel(state, day, isToday),
    queue: [],
  };
}

export function remindersWidgetProps(state: AppState, day: DayKey): RemindersWidgetProps {
  const open = state.reminders
    .filter((r) => !r.deletedAt && !r.done)
    .sort((a, b) => (a.remindAt ?? Infinity) - (b.remindAt ?? Infinity) || a.createdAt - b.createdAt);
  return {
    title: t('Reminders'),
    empty: t('Nothing to remember'),
    moreLabel: t('{n} more', { n: '{n}' }),
    open: open.length,
    newLabel: t('New reminder'),
    short: t('Reminder'),
    items: open.slice(0, MAX_ROWS).map((r) => ({
      id: r.id,
      k: 'reminder',
      day,
      title: r.title,
      sub: r.remindAt ? reminderWhen(r.remindAt, day, state.settings.use24h) : '',
      ...widgetIcon(''),
      done: false,
      count: 0,
      target: 1,
    })),
    queue: [],
  };
}

function reminderWhen(at: number, day: DayKey, use24h: boolean) {
  const d = new Date(at);
  const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return key === day ? formatTime(hhmm, use24h) : formatDay(key, { relative: true });
}

export function focusWidgetProps(state: AppState, now = Date.now()): FocusWidgetProps {
  const { timer, settings } = state;
  const running = timer.status === 'running' && !!timer.endsAt && timer.endsAt > now;
  const status = running ? 'running' : timer.status === 'paused' ? 'paused' : 'idle';
  const presets = [...new Set([15, settings.focusMinutes || 25, 50])].sort((a, b) => a - b).slice(0, 3);
  return {
    status,
    endsAt: running ? timer.endsAt! : 0,
    // A paused-and-resumed stopwatch: shift the start so the count-up shows the time done.
    startedAt: running ? (timer.countUp ? timer.endsAt! - timer.durationSec * 1000 : (timer.startedAt ?? now)) : 0,
    countsUp: !!timer.countUp,
    title: timer.mode === 'break' ? t('Break') : timer.countUp ? t('Stopwatch') : t('Focus'),
    label: status === 'idle' ? '' : timer.label,
    pausedLabel: status === 'paused' ? t('Paused') + ' · ' + minutesLabel(Math.ceil(timer.remainingSec / 60)) : '',
    presets: presets.map((m) => ({ minutes: m, label: minutesLabel(m) })),
    defaultMinutes: settings.focusMinutes || 25,
    tapToStart: t('Tap to start {n} min', { n: settings.focusMinutes || 25 }),
  };
}

export function countdownWidgetProps(state: AppState, day: DayKey, art?: WidgetArt): CountdownWidgetProps {
  const upcoming = sortCountdowns(state.countdowns.filter((c) => !c.deletedAt && isUpcoming(c, day)), day).slice(0, 3);
  return {
    items: upcoming.map((c) => {
      const days = daysUntil(c, day);
      // Old or imported data can miss a colour; widgets still need a real one.
      const hex = /^#[0-9a-f]{6}$/i.test(c.color ?? '') ? c.color : DEFAULT_ITEM_COLOR;
      return {
        title: c.title,
        ...widgetIcon(c.icon, art),
        color: itemColor(hex, false),
        ink: textOn(itemColor(hex, false)),
        colorDark: itemColor(hex, true),
        inkDark: textOn(itemColor(hex, true)),
        big: days === 0 ? t('Today') : String(days),
        small: days === 0 ? '' : tn(days, 'day left', 'days left'),
      };
    }),
    empty: t('No countdowns yet'),
  };
}

/** Your streak and this week. For tomorrow's entry nothing is done yet, so it counts up to today. */
export function streakWidgetProps(state: AppState, day: DayKey, isToday: boolean): StreakWidgetProps {
  const { stats, settings } = state;
  const streak = currentStreak(stats.activeDays, isToday ? day : addDays(day, -1), hasStreakGrace(settings.plan));
  const bestN = Math.max(stats.bestStreak, streak);
  const active = new Set(stats.activeDays);
  const letters = weekdayLetters(settings.weekStartsOn);
  const first = startOfWeek(day, settings.weekStartsOn);
  const week = letters.map((letter, i) => {
    const d = addDays(first, i);
    const state: 1 | 0 | -1 = active.has(d) && (isToday || d < day) ? 1 : d >= day ? -1 : 0;
    return { letter, state, today: d === day };
  });
  const best = bestN ? `${t('Best streak')} ${bestN}` : '';
  return {
    title: t('Streak'),
    streak,
    best,
    unit: t('day streak'),
    line: (streak ? t('{n}-day streak', { n: streak }) : t('Streak') + ' 0') + (best ? ` · ${best}` : ''),
    week,
  };
}

/** Today now, then tomorrow from midnight, so a widget turns over without the app. */
/** Notes widget rows: pinned first, then the latest you wrote, as in the app. */
export function notesWidgetProps(state: AppState): NotesWidgetProps {
  const live = sortNotes(state.notes.filter((n) => !n.deletedAt && noteLabel(n)));
  return {
    title: t('Notes'),
    newLabel: t('New idea'),
    short: t('Note'),
    hint: t('Tap and start typing'),
    count: live.length,
    notes: live.slice(0, 8).map((n) => {
      const p = checkProgress(n);
      return { id: n.id, title: noteLabel(n), sub: p.total ? `${p.done}/${p.total}` : '', pinned: !!n.pinned };
    }),
  };
}

/** Notes don't change at midnight, so one entry is enough. */
export function notesTimeline(state: AppState, now = new Date()) {
  return [{ date: now, props: notesWidgetProps(state) }];
}

function dayTimeline<P>(today: DayKey, now: Date, make: (day: DayKey, isToday: boolean) => P) {
  const tomorrow = addDays(today, 1);
  return [
    { date: now, props: make(today, true) },
    { date: combine(tomorrow, '00:00'), props: make(tomorrow, false) },
  ];
}

/** Every icon the widgets may draw today or tomorrow, so their pictures can be put in place first. */
export function iconsOnWidgets(state: AppState, today: DayKey): string[] {
  const tasks = state.tasks.filter((x) => !x.deletedAt && x.icon);
  const plans = [today, addDays(today, 1)].flatMap((day) => occurrencesOn(tasks, day).map((o) => o.task.icon));
  const habits = state.habits.filter((h) => !h.deletedAt && !h.archived).map((h) => h.icon);
  const countdowns = state.countdowns.filter((c) => !c.deletedAt).map((c) => c.icon);
  return [...new Set([...plans, ...habits, ...countdowns])].filter((v): v is string => !!v);
}

export function widgetTimeline(state: AppState, today: DayKey, art?: WidgetArt, now = new Date()) {
  return dayTimeline(today, now, (d, isToday) => widgetPropsFor(state, d, isToday, art));
}

export function habitsTimeline(state: AppState, today: DayKey, art?: WidgetArt, now = new Date()) {
  return dayTimeline(today, now, (d, isToday) => habitsWidgetProps(state, d, isToday, art));
}

export function addPlanTimeline(state: AppState, today: DayKey, now = new Date()) {
  return dayTimeline(today, now, (d) => addPlanWidgetProps(state, d));
}

export function remindersTimeline(state: AppState, today: DayKey, now = new Date()) {
  return dayTimeline(today, now, (d) => remindersWidgetProps(state, d));
}

export function countdownTimeline(state: AppState, today: DayKey, art?: WidgetArt, now = new Date()) {
  return dayTimeline(today, now, (d) => countdownWidgetProps(state, d, art));
}

export function streakTimeline(state: AppState, today: DayKey, now = new Date()) {
  return dayTimeline(today, now, (d, isToday) => streakWidgetProps(state, d, isToday));
}

/** While a timer runs: show it, then go back to the start buttons when it ends. */
export function focusTimeline(state: AppState, now = new Date()) {
  const props = focusWidgetProps(state, now.getTime());
  const entries = [{ date: now, props }];
  if (props.status === 'running') {
    entries.push({ date: new Date(props.endsAt), props: focusWidgetProps({ ...state, timer: { ...state.timer, status: 'idle' } }, props.endsAt) });
  }
  return entries;
}

/** Every tap waiting in any widget's timeline, oldest first. */
/**
 * iOS keeps widget props in UserDefaults, which throws on null (and stops the
 * app). Drop nulls, undefined and non-finite numbers, whatever the data held.
 */
export function plistSafe<T>(v: T): T {
  if (Array.isArray(v)) return v.filter((x) => x !== null && x !== undefined).map(plistSafe) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) {
      if (x === null || x === undefined || typeof x === 'function') continue;
      if (typeof x === 'number' && !Number.isFinite(x)) continue;
      out[k] = plistSafe(x);
    }
    return out as T;
  }
  return v;
}

export function collectActions(timelines: { props?: { queue?: unknown } | null }[][]): WidgetAction[] {
  const out: WidgetAction[] = [];
  for (const entries of timelines) {
    for (const e of entries) {
      const q = e.props?.queue;
      if (Array.isArray(q)) for (const a of q) if (isAction(a)) out.push(a);
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

function isAction(a: unknown): a is WidgetAction {
  if (!a || typeof a !== 'object') return false;
  const x = a as Record<string, unknown>;
  return (x.k === 'task' || x.k === 'habit' || x.k === 'reminder') && typeof x.id === 'string' && typeof x.day === 'string' && typeof x.done === 'boolean';
}
