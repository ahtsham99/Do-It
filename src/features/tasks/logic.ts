import {
  addDays,
  daysInMonth,
  diffDays,
  fromKey,
  nowTime,
  todayKey,
  weekday,
  weekdayShort,
  type DayKey,
} from '@/lib/dates';
import type { Repeat, Task } from '@/store/types';
import { t, tk } from '@/lib/i18n';

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: tk('Never'),
  daily: tk('Every day'),
  weekdays: tk('Weekdays'),
  weekly: tk('Every week'),
  monthly: tk('Every month'),
  days: tk('Chosen days'),
};

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKDAYS = [1, 2, 3, 4, 5];
const WEEKEND = [0, 6];
const same = (a: number[], b: number[]) => a.length === b.length && a.every((d) => b.includes(d));

/** Clean list of weekdays (0 = Sunday … 6 = Saturday), sorted, no repeats. */
export function cleanDays(v: unknown): number[] {
  if (!Array.isArray(v)) return [];
  return [...new Set(v.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
}

/** The weekdays a task repeats on, or null when it doesn't repeat by weekday (none, monthly). */
export function repeatWeekdays(task: Pick<Task, 'repeat' | 'repeatDays' | 'date'>): number[] | null {
  switch (task.repeat) {
    case 'daily':
      return ALL_DAYS;
    case 'weekdays':
      return WEEKDAYS;
    case 'weekly':
      return [weekday(task.date)];
    case 'days':
      return cleanDays(task.repeatDays);
    default:
      return null;
  }
}

/** Picked weekdays → how the task is stored. No days means it doesn't repeat. */
export function repeatFromDays(days: number[]): { repeat: Repeat; repeatDays?: number[] } {
  const d = cleanDays(days);
  if (!d.length) return { repeat: 'none' };
  if (d.length === 7) return { repeat: 'daily' };
  if (same(d, WEEKDAYS)) return { repeat: 'weekdays' };
  return { repeat: 'days', repeatDays: d };
}

/** "Never", "Every day", "Weekdays", "Weekends", "Every month", or "Mon, Wed" (in week order). */
export function repeatSummary(task: Pick<Task, 'repeat' | 'repeatDays' | 'date'>, weekStartsOn: 0 | 1 = 1): string {
  if (task.repeat === 'none') return t('Never');
  if (task.repeat === 'monthly') return t('Every month');
  const d = repeatWeekdays(task) ?? [];
  if (!d.length) return t('Never');
  if (d.length === 7) return t('Every day');
  if (same(d, WEEKDAYS)) return t('Weekdays');
  if (same(d, WEEKEND)) return t('Weekends');
  const ordered = [...d].sort((a, b) => ((a - weekStartsOn + 7) % 7) - ((b - weekStartsOn + 7) % 7));
  // 2024-01-07 was a Sunday.
  return ordered.map((n) => weekdayShort(addDays('2024-01-07', n))).join(', ');
}

export const REMINDER_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: 'None' },
  { value: 0, label: 'At time' },
  { value: 10, label: '10 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hour' },
  { value: 1440, label: '1 day' },
];

export function reminderLabel(r: number | null) {
  if (r == null) return t('No reminder');
  if (r === 0) return t('At time');
  const o = REMINDER_OPTIONS.find((x) => x.value === r);
  return t('{time} before', { time: o ? t(o.label) : t('{m} min', { m: r }) });
}

/** Does the task have an occurrence on `day`? */
export function occursOn(task: Task, day: DayKey): boolean {
  if (task.deletedAt) return false;
  if (day < task.date) return false;
  if (task.skippedDates?.includes(day)) return false;
  switch (task.repeat) {
    case 'none':
      return day === task.date;
    case 'daily':
      return true;
    case 'weekdays': {
      const wd = weekday(day);
      return wd >= 1 && wd <= 5;
    }
    case 'weekly':
      return weekday(day) === weekday(task.date);
    case 'monthly': {
      const want = fromKey(task.date).getDate();
      const d = fromKey(day).getDate();
      return d === Math.min(want, daysInMonth(day));
    }
    case 'days':
      return cleanDays(task.repeatDays).includes(weekday(day));
    default:
      return false;
  }
}

export function isDone(task: Task, day: DayKey): boolean {
  return task.completedDates.includes(task.repeat === 'none' ? task.date : day);
}

/** The user said they missed this occurrence (and hasn't since ticked it). */
export function isMissed(task: Task, day: DayKey): boolean {
  return !!task.missedDates?.includes(task.repeat === 'none' ? task.date : day) && !isDone(task, day);
}

/** Done or missed: nothing left to do, so no more nudges, alerts or chasing. */
export function isClosed(task: Task, day: DayKey): boolean {
  return isDone(task, day) || isMissed(task, day);
}

export interface Occurrence {
  task: Task;
  day: DayKey;
  done: boolean;
  /** Marked as missed (never true together with done). */
  missed: boolean;
}

/** Still to do: neither done nor missed. */
export const isOpen = (o: Occurrence) => !o.done && !o.missed;

export function sortOccurrences(a: Occurrence, b: Occurrence) {
  if (a.day !== b.day) return a.day < b.day ? -1 : 1;
  if (isOpen(a) !== isOpen(b)) return isOpen(a) ? -1 : 1;
  const at = a.task.time ?? '';
  const bt = b.task.time ?? '';
  if (at !== bt) return at === '' ? -1 : bt === '' ? 1 : at < bt ? -1 : 1;
  return a.task.createdAt - b.task.createdAt;
}

export function occurrencesOn(tasks: Task[], day: DayKey): Occurrence[] {
  return tasks
    .filter((t) => occursOn(t, day))
    .map((task) => ({ task, day, done: isDone(task, day), missed: isMissed(task, day) }))
    .sort(sortOccurrences);
}

export function occurrencesInRange(tasks: Task[], start: DayKey, days: number): Occurrence[] {
  const out: Occurrence[] = [];
  for (let i = 0; i < days; i++) out.push(...occurrencesOn(tasks, addDays(start, i)));
  return out;
}

/** Next occurrence on/after `from` (within a year), or null. */
export function nextOccurrence(task: Task, from: DayKey = todayKey()): DayKey | null {
  if (task.repeat === 'none') return task.date >= from ? task.date : null;
  let d = from < task.date ? task.date : from;
  for (let i = 0; i < 400; i++, d = addDays(d, 1)) if (occursOn(task, d) && !isClosed(task, d)) return d;
  return null;
}

/**
 * Overdue = an unfinished one-off task from a previous day, or anything due
 * today whose time has already passed. Missed repeats of earlier days are
 * not resurrected (they behave like missed habits instead).
 */
export function overdue(tasks: Task[], today = todayKey(), now = nowTime()): Occurrence[] {
  const out: Occurrence[] = [];
  for (const task of tasks) {
    if (task.deletedAt) continue;
    if (task.repeat === 'none') {
      if (isClosed(task, task.date)) continue;
      if (task.date < today || (task.date === today && task.time && task.time < now)) {
        out.push({ task, day: task.date, done: false, missed: false });
      }
    } else if (occursOn(task, today) && !isClosed(task, today) && task.time && task.time < now) {
      out.push({ task, day: today, done: false, missed: false });
    }
  }
  return out.sort(sortOccurrences);
}

export function daysOverdue(day: DayKey, today = todayKey()) {
  return Math.max(0, diffDays(day, today));
}
