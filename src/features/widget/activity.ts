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
  /** The plan's id and day, so a tap on its circle can tick it off. */
  id: string;
  day: DayKey;
  time: string;
  title: string;
  done: boolean;
}

/** A tick made on the card, waiting for the app to apply it (same shape as a widget tap). */
export interface ActivityTap {
  k: 'task';
  id: string;
  day: DayKey;
  done: boolean;
  count: number;
  /** When it was tapped (epoch ms). */
  at: number;
}

/** One part of the day: from this hour on, greet like this. */
export type ArtPart = 'morning' | 'afternoon' | 'evening' | 'night';

export interface DayPart {
  /** Hour of the day (0–23) this part starts at. */
  from: number;
  /** Which picture to draw behind the card. */
  art: ArtPart;
  /** "☀️ Good morning, Sham" */
  greeting: string;
  /** Emoji for the small Dynamic Island spot. */
  icon: string;
}

export interface TodayActivityProps {
  day: DayKey;
  /** Greeting when the card was last drawn by the app (fallback). */
  greeting: string;
  /**
   * The greetings for every part of the day, earliest first. The card picks
   * the one for the current hour each time iOS draws it, so it doesn't stay
   * on "Good morning" in the afternoon.
   */
  parts: DayPart[];
  /** End of the day (ms); after this the card is drawn faded. */
  endsAt: number;
  /**
   * Folder (file:// URL, shared with the widget extension) holding the
   * time-of-day pictures, or '' to draw the card without them.
   */
  artDir: string;
  line: string;
  done: number;
  total: number;
  /** "2 of 5" */
  progress: string;
  /** Every plan today (open first); the card shows a page of ACTIVITY_ROWS. */
  rows: TodayActivityRow[];
  /** Which page of rows the card shows (its arrows change it). */
  page: number;
  /** Ticks made on the card that the app hasn't applied yet. */
  queue: ActivityTap[];
  /** Things to remember today, joined: "Call mum · Pay rent". */
  reminders: string;
  /** Card colours from the app colour the person chose. */
  bg: string;
  fg: string;
  ring: string;
  allDone: boolean;
}

export const ACTIVITY_ROWS = 3;
/** Most plans the card carries (iOS caps a Live Activity's data at 4 KB). */
export const ACTIVITY_MAX_ROWS = 12;

/** Start hours of morning, afternoon, evening and night. */
export const DAY_PART_HOURS = { morning: 5, afternoon: 12, evening: 17, night: 20 } as const;

export function dayParts(name?: string): DayPart[] {
  const g = (plain: string, named: string) => (name ? t(named, { name }) : t(plain));
  const late = { art: 'night' as const, greeting: `🌙 ${g('Up late', 'Up late, {name}')}`, icon: '🌙' };
  return [
    { from: 0, ...late },
    { from: DAY_PART_HOURS.morning, art: 'morning', greeting: `☀️ ${g('Good morning', 'Good morning, {name}')}`, icon: '☀️' },
    { from: DAY_PART_HOURS.afternoon, art: 'afternoon', greeting: `🌤️ ${g('Good afternoon', 'Good afternoon, {name}')}`, icon: '🌤️' },
    { from: DAY_PART_HOURS.evening, art: 'evening', greeting: `🌅 ${g('Good evening', 'Good evening, {name}')}`, icon: '🌅' },
    { from: DAY_PART_HOURS.night, art: 'night', greeting: `🌙 ${g('Good evening', 'Good evening, {name}')}`, icon: '🌙' },
  ];
}

/**
 * How far the sun sits below its highest spot (points), for the hour: it climbs
 * through the morning and sinks through the evening. iOS slides it to the new
 * spot each time the card is redrawn.
 */
export function sunDrop(art: ArtPart, hour: number, minute = 0): number {
  const h = hour + minute / 60;
  const clamp = (x: number) => Math.min(1, Math.max(0, x));
  if (art === 'morning') return Math.round(50 * (1 - clamp((h - DAY_PART_HOURS.morning) / (DAY_PART_HOURS.afternoon - DAY_PART_HOURS.morning))));
  if (art === 'evening') return Math.round(30 * clamp((h - DAY_PART_HOURS.evening) / (DAY_PART_HOURS.night - DAY_PART_HOURS.evening)));
  return 0;
}

/** The part of the day for an hour (same rule the card itself uses). */
export function partAt(parts: DayPart[], hour: number): DayPart {
  let found = parts[0];
  for (const p of parts) if (p.from <= hour) found = p;
  return found;
}

/**
 * When the greeting next changes (the start of the next part of the day), or
 * the end of the day. iOS redraws the card at this time, so the greeting moves
 * on by itself even if the app isn't opened.
 */
export function nextPartChange(day: DayKey, now: Date = new Date()): Date {
  const end = activityStaleDate(day);
  const starts = Object.values(DAY_PART_HOURS).map((h) => combine(day, `${String(h).padStart(2, '0')}:00`));
  const next = starts.filter((d) => d.getTime() > now.getTime()).sort((a, b) => a.getTime() - b.getTime())[0];
  return next && next.getTime() < end.getTime() ? next : end;
}

/** Open plans first (in time order), then done ones. */
export function todayActivityProps(state: AppState, day: DayKey, now: Date = new Date()): TodayActivityProps | null {
  const { settings } = state;
  const tasks = state.tasks.filter((x) => !x.deletedAt);
  const all = occurrencesOn(tasks, day);
  const reminders = state.reminders
    .filter((r) => !r.deletedAt && !r.done && r.remindAt && toKey(new Date(r.remindAt)) === day)
    .sort((a, b) => (a.remindAt ?? 0) - (b.remindAt ?? 0));
  if (!all.length && !reminders.length) return null;
  const done = all.filter((o) => o.done).length;
  const ordered = [...all.filter((o) => !o.done), ...all.filter((o) => o.done)];
  const rows = ordered.slice(0, ACTIVITY_MAX_ROWS).map((o) => ({
    id: o.task.id,
    day,
    time: o.task.time ? formatTime(o.task.time, settings.use24h) : '',
    title: o.task.title.length > 32 ? `${o.task.title.slice(0, 31)}…` : o.task.title,
    done: o.done,
  }));
  const name = settings.name?.trim();
  const c = colorFor(settings.nightColor, settings.customColor);
  const allDone = all.length > 0 && done === all.length;
  const parts = dayParts(name);
  return {
    day,
    greeting: partAt(parts, now.getHours()).greeting,
    parts,
    endsAt: activityStaleDate(day).getTime(),
    artDir: '',
    line: allDone ? pick('allDone', settings.tone, day) : pick('morningBrief', settings.tone, day),
    done,
    total: all.length,
    progress: all.length ? t('{done} of {total}', { done, total: all.length }) : tn(reminders.length, '{n} reminder', '{n} reminders'),
    rows,
    page: 0,
    queue: [],
    // One line on the card; cut so a long list can't push it past iOS's 4 KB.
    reminders: reminders.length ? `🔔 ${reminders.map((r) => r.title).join(' · ')}`.slice(0, 120) : '',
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
