import { parseQuickAdd } from '@/features/tasks/parseQuickAdd';
import { formatDay, formatTime, toKey, timeFromDate } from '@/lib/dates';
import { locale } from '@/lib/i18n';
import type { ReminderItem } from '@/store/types';

import { alertTime, parseWhen } from './parseWhen';

/**
 * "Call dentist tomorrow 9am" (in any of the app's languages) → title + alert time.
 * A day without a time alerts at 9am; a time already past today means tomorrow.
 */
export function parseReminder(text: string, now = new Date(), loc = locale()) {
  const today = toKey(now);
  const w = parseWhen(text, loc, today);
  const p = parseQuickAdd(w.title, today);
  const remindAt = alertTime({ date: w.date ?? p.date, time: w.time ?? p.time, inMinutes: w.inMinutes }, now);
  return { title: remindAt ? p.title : text.trim(), remindAt };
}

export function whenLabel(ms: number, use24h: boolean) {
  const d = new Date(ms);
  return `${formatDay(toKey(d))} · ${formatTime(timeFromDate(d), use24h)}`;
}

/** Due now (and not snoozed into the future). */
export function isDue(r: ReminderItem, now = Date.now()) {
  if (r.done || r.deletedAt || !r.remindAt) return false;
  if (r.snoozedUntil && r.snoozedUntil > now) return false;
  return (r.snoozedUntil ?? r.remindAt) <= now;
}
