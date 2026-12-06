import { addDays, addMonths, diffDays, formatDay, formatTime, todayKey, type DayKey } from '@/lib/dates';
import type { Countdown } from '@/store/types';
import { t, tn } from '@/lib/i18n';

export const DEFAULT_CATEGORIES = ['Exams', 'Appointments', 'Holidays', 'Birthdays', 'Deadlines', 'Events'];

export const CATEGORY_DEFAULTS: Record<string, { icon: string; color: string }> = {
  Exams: { icon: '🎓', color: '#2F4F40' },
  Appointments: { icon: '🩺', color: '#3F7C7A' },
  Holidays: { icon: '✈️', color: '#B5873A' },
  Birthdays: { icon: '🎂', color: '#A8554B' },
  Deadlines: { icon: '🚩', color: '#7A5C8E' },
  Events: { icon: '✨', color: '#4A6B8A' },
};

export const COUNTDOWN_ICONS = [
  '🎓', '📚', '🧪', '📝', '🩺', '🦷', '✈️', '🚗',
  '🏖️', '🏔️', '🎂', '🎁', '❤️', '💍', '🎉', '🎵',
  '🎟️', '🎬', '🏆', '⚽', '🏀', '🚴', '💼', '🚩',
  '🚀', '🏠', '🐾', '🍽️', '☀️', '❄️', '⭐', '✨',
];

type When = Pick<Countdown, 'date' | 'endDate' | 'repeat'>;

/** Days from the start to the last day (0 for a one-day countdown). */
function span(c: When) {
  return c.endDate && c.endDate > c.date ? diffDays(c.date, c.endDate) : 0;
}

/** The k-th occurrence's start of a repeating countdown (k = 0 is its own date). */
function shift(c: When, k: number): DayKey {
  if (c.repeat === 'weekly') return addDays(c.date, 7 * k);
  if (c.repeat === 'monthly') return addMonths(c.date, k);
  if (c.repeat === 'yearly') return addMonths(c.date, 12 * k);
  return c.date;
}

/**
 * The occurrence that matters today: the one happening now or the next one.
 * A countdown that doesn't repeat always has just its own dates (even when past).
 */
export function occurrence(c: When, today = todayKey()): { start: DayKey; end: DayKey } {
  const len = span(c);
  const repeat = c.repeat ?? 'none';
  if (repeat === 'none' || addDays(c.date, len) >= today) return { start: c.date, end: addDays(c.date, len) };
  // First occurrence that hasn't ended yet: its start must be on or after this day.
  const target = addDays(today, -len);
  let k: number;
  if (repeat === 'weekly') k = Math.ceil(diffDays(c.date, target) / 7);
  else {
    const [y, m] = c.date.split('-').map(Number);
    const [ty, tm] = target.split('-').map(Number);
    k = Math.max(1, Math.floor(((ty - y) * 12 + (tm - m)) / (repeat === 'yearly' ? 12 : 1)));
    while (shift(c, k) < target) k++;
  }
  const start = shift(c, k);
  return { start, end: addDays(start, len) };
}

/** Still to come or happening now (a repeating countdown always is). */
export function isUpcoming(c: When, today = todayKey()) {
  return occurrence(c, today).end >= today;
}

/** Positive = days left, negative = days ago (since it ended), 0 = today or happening now. */
export function daysUntil(c: When, today = todayKey()) {
  const { start, end } = occurrence(c, today);
  if (start > today) return diffDays(today, start);
  if (end >= today) return 0;
  return diffDays(today, end);
}

/** "Tue, 30 Mar 2027 · 6pm" or "Sun, 20 Dec · 8 days" for the occurrence shown now. */
export function whenLabel(c: When & Pick<Countdown, 'time'>, use24h = false, today = todayKey()) {
  const { start, end } = occurrence(c, today);
  const first = formatDay(start, { relative: false });
  const n = diffDays(start, end) + 1;
  const day = n > 1 ? `${first} · ${tn(n, '{n} day', '{n} days')}` : first;
  return c.time ? `${day} · ${formatTime(c.time, use24h)}` : day;
}

/** Soonest first: upcoming by next start, past by most recent end first. */
export function sortCountdowns<T extends When>(items: T[], today = todayKey()): T[] {
  const withWhen = items.map((c) => ({ c, o: occurrence(c, today) }));
  const upcoming = withWhen.filter((x) => x.o.end >= today).sort((a, b) => (a.o.start < b.o.start ? -1 : a.o.start > b.o.start ? 1 : 0));
  const past = withWhen.filter((x) => x.o.end < today).sort((a, b) => (a.o.end > b.o.end ? -1 : a.o.end < b.o.end ? 1 : 0));
  return [...upcoming, ...past].map((x) => x.c);
}

export function countdownLabel(days: number) {
  if (days === 0) return { big: t('Today'), small: '' };
  if (days > 0) return { big: String(days), small: tn(days, 'day left', 'days left') };
  return { big: String(-days), small: tn(-days, 'day ago', 'days ago') };
}

export interface CountdownGroup {
  category: string;
  items: Countdown[];
}

/**
 * Group by category. Sections are ordered by their soonest upcoming event;
 * inside a section upcoming events come first (soonest first), then past ones.
 */
export function groupCountdowns(items: Countdown[], today = todayKey()): CountdownGroup[] {
  const map = new Map<string, Countdown[]>();
  for (const c of items) map.set(c.category, [...(map.get(c.category) ?? []), c]);
  const groups = [...map.entries()].map(([category, list]) => {
    const sorted = sortCountdowns(list, today);
    const first = sorted[0] && isUpcoming(sorted[0], today) ? occurrence(sorted[0], today).start : '9999';
    return { category, items: sorted, next: first };
  });
  groups.sort((a, b) => (a.next < b.next ? -1 : a.next > b.next ? 1 : a.category.localeCompare(b.category)));
  return groups.map(({ category, items }) => ({ category, items }));
}
