import { pick } from '@/features/nudges/messages';
import { occurrencesOn } from '@/features/tasks/logic';
import { combine, formatTime, toKey, type DayKey } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import type { AppState } from '@/store/types';
import { colorFor } from '@/theme/colors';

/*
 * The "Today" card on the Lock Screen (a Live Activity): plain data, every
 * string translated here, because the card runs in the widget extension.
 */

export interface TodayActivityRow {
  time: string;
  title: string;
  done: boolean;
}

export interface TodayActivityProps {
  day: DayKey;
  greeting: string;
  line: string;
  done: number;
  total: number;
  /** "2 of 5" */
  progress: string;
  rows: TodayActivityRow[];
  /** "+2 more" under the rows, or ''. */
  more: string;
  /** Things to remember today, joined: "Call mum · Pay rent". */
  reminders: string;
  /** Card colours from the app colour the person chose. */
  bg: string;
  fg: string;
  ring: string;
  allDone: boolean;
}

export const ACTIVITY_ROWS = 3;

/** Open plans first (in time order), then done ones. */
export function todayActivityProps(state: AppState, day: DayKey): TodayActivityProps | null {
  const { settings } = state;
  const tasks = state.tasks.filter((x) => !x.deletedAt);
  const all = occurrencesOn(tasks, day);
  const reminders = state.reminders
    .filter((r) => !r.deletedAt && !r.done && r.remindAt && toKey(new Date(r.remindAt)) === day)
    .sort((a, b) => (a.remindAt ?? 0) - (b.remindAt ?? 0));
  if (!all.length && !reminders.length) return null;
  const done = all.filter((o) => o.done).length;
  const ordered = [...all.filter((o) => !o.done), ...all.filter((o) => o.done)];
  const rows = ordered.slice(0, ACTIVITY_ROWS).map((o) => ({ time: o.task.time ? formatTime(o.task.time, settings.use24h) : '', title: o.task.title, done: o.done }));
  const name = settings.name?.trim();
  const c = colorFor(settings.nightColor, settings.customColor);
  const allDone = all.length > 0 && done === all.length;
  return {
    day,
    greeting: `☀️ ${name ? t('Good morning, {name}', { name }) : t('Good morning')}`,
    line: allDone ? pick('allDone', settings.tone, day) : pick('morningBrief', settings.tone, day),
    done,
    total: all.length,
    progress: all.length ? t('{done} of {total}', { done, total: all.length }) : tn(reminders.length, '{n} reminder', '{n} reminders'),
    rows,
    more: ordered.length > ACTIVITY_ROWS ? `+${t('{n} more', { n: ordered.length - ACTIVITY_ROWS })}` : '',
    reminders: reminders.length ? `🔔 ${reminders.map((r) => r.title).join(' · ')}` : '',
    bg: c.glow[1],
    fg: c.accentText === '#0B0B0B' ? '#0B0B0B' : '#FFFFFF',
    ring: c.swatch[0],
    allDone,
  };
}

/** The card is de-emphasised after the day ends (the app replaces it next time it opens). */
export function activityStaleDate(day: DayKey) {
  return combine(day, '23:59');
}
