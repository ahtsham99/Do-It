import { pick } from '@/features/nudges/messages';
import { occurrencesOn } from '@/features/tasks/logic';
import { combine, formatTime, toKey, type DayKey } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import { deviceZone, placeForZone, sunTimes } from '@/lib/sun';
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

/** Which picture the card draws behind its text. */
export type ArtPart = 'morning' | 'afternoon' | 'evening' | 'night';

/** One stretch of the day: from this moment on, greet like this. */
export interface DayPart {
  /** When this part starts (epoch ms). */
  at: number;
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
   * The greetings and pictures for every part of the day, earliest first,
   * timed to the local sunrise and sunset. The card picks the one for the
   * moment iOS draws it, so it doesn't stay on "Good afternoon" after dark.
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
  /**
   * 'sky': the card's colour follows the time-of-day picture (the default
   * look); 'app': it uses the app colour the person chose (bg and ring).
   */
  look: 'sky' | 'app';
  /** Card colours from the app colour the person chose (used when look is 'app'). */
  bg: string;
  fg: string;
  ring: string;
  allDone: boolean;
}

export const ACTIVITY_ROWS = 3;

/**
 * The default ("Sky") card: a top-to-bottom sky for each picture, which the
 * picture fades into. Same values as in TodayActivity.tsx (the card can't
 * import app code); the Widgets page preview uses these.
 */
export const SKY_FILL: Record<ArtPart, [string, string]> = {
  morning: ['#4A86BC', '#B47E66'],
  afternoon: ['#2A70B0', '#4D95CE'],
  evening: ['#3A2C5E', '#9E4E68'],
  night: ['#0B1830', '#1B2F52'],
};
/** The ring and tick circles on the default card: the sun's gold. */
export const SKY_RING = '#FFD24A';
/** Most plans the card carries (iOS caps a Live Activity's data at 4 KB). */
export const ACTIVITY_MAX_ROWS = 12;

const MIN = 60000;
const ICON: Record<ArtPart, string> = { morning: '☀️', afternoon: '🌤️', evening: '🌅', night: '🌙' };

/**
 * The day's parts, timed to the sun where the phone is:
 * - picture: night until 30 min before sunrise, morning until noon,
 *   afternoon until 45 min before sunset, sunset until 40 min after it, then night;
 * - greeting: "Up late" until 5:00, "Good morning" until noon, "Good afternoon"
 *   until the sunset picture or 18:00 (whichever is first), then "Good evening".
 * Without sun times (polar day/night) it falls back to 5:00 / 12:00 / 17:00 / 20:00.
 */
export function dayParts(name: string | undefined, day: DayKey, place: [number, number] = placeForZone(deviceZone(), new Date().getTimezoneOffset())): DayPart[] {
  const g = (plain: string, named: string) => (name ? t(named, { name }) : t(plain));
  const greet = {
    late: g('Up late', 'Up late, {name}'),
    morning: g('Good morning', 'Good morning, {name}'),
    afternoon: g('Good afternoon', 'Good afternoon, {name}'),
    evening: g('Good evening', 'Good evening, {name}'),
  };
  const at = (hm: string) => combine(day, hm).getTime();
  const sun = sunTimes(combine(day, '12:00'), place[0], place[1]);
  const noon = at('12:00');
  // Keep the moments in order even in the far north/south.
  const rise = sun ? Math.min(sun.sunrise.getTime() - 30 * MIN, noon - MIN) : at('05:00');
  const dusk = sun ? Math.max(sun.sunset.getTime() - 45 * MIN, noon + MIN) : at('17:00');
  const dark = sun ? Math.max(sun.sunset.getTime() + 40 * MIN, dusk + MIN) : at('20:00');
  const evening = Math.min(dusk, at('18:00'));
  const artAt = (x: number): ArtPart => (x < rise ? 'night' : x < noon ? 'morning' : x < dusk ? 'afternoon' : x < dark ? 'evening' : 'night');
  const greetAt = (x: number) => (x < Math.min(at('05:00'), rise) ? greet.late : x < noon ? greet.morning : x < evening ? greet.afternoon : greet.evening);
  const end = activityStaleDate(day).getTime();
  const moments = [...new Set([at('00:00'), at('05:00'), rise, noon, evening, dusk, dark])].filter((x) => x < end).sort((x, y) => x - y);
  const parts: DayPart[] = [];
  for (const x of moments) {
    const art = artAt(x);
    const greeting = `${ICON[art]} ${greetAt(x)}`;
    const last = parts[parts.length - 1];
    if (last && last.art === art && last.greeting === greeting) continue;
    parts.push({ at: x, art, greeting, icon: ICON[art] });
  }
  return parts;
}

/** The part of the day at a moment (same rule the card itself uses). */
export function partAt(parts: DayPart[], now: number): DayPart {
  let found = parts[0];
  for (const p of parts) if (p.at <= now) found = p;
  return found;
}

/**
 * How far the sun sits below its highest spot (points): it climbs through the
 * morning picture and sinks through the sunset one. Same rule as in
 * TodayActivity.tsx (the card can't import app code).
 */
export function sunDrop(parts: DayPart[], now: number): number {
  let i = 0;
  for (let j = 0; j < parts.length; j++) if (parts[j].at <= now) i = j;
  const art = parts[i].art;
  let first = i;
  while (first > 0 && parts[first - 1].art === art) first--;
  let next = i + 1;
  while (next < parts.length && parts[next].art === art) next++;
  const from = parts[first].at;
  const to = next < parts.length ? parts[next].at : from;
  const k = to > from ? Math.min(1, Math.max(0, (now - from) / (to - from))) : 1;
  if (art === 'morning') return Math.round(50 * (1 - k));
  if (art === 'evening') return Math.round(30 * k);
  return 0;
}

/**
 * When the card next changes (the next part of the day), or the end of the
 * day. iOS redraws the card at this time, even if the app isn't opened.
 */
export function nextPartChange(parts: DayPart[], day: DayKey, now: Date = new Date()): Date {
  const end = activityStaleDate(day);
  const next = parts.find((p) => p.at > now.getTime());
  return next && next.at < end.getTime() ? new Date(next.at) : end;
}

/** Open plans first (in time order), then done ones. */
export function todayActivityProps(state: AppState, day: DayKey, now: Date = new Date(), place?: [number, number]): TodayActivityProps | null {
  const { settings } = state;
  const tasks = state.tasks.filter((x) => !x.deletedAt);
  // Missed plans are closed but not done: they leave the card.
  const all = occurrencesOn(tasks, day).filter((o) => !o.missed);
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
  const parts = dayParts(name, day, place);
  return {
    day,
    greeting: partAt(parts, now.getTime()).greeting,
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
    look: settings.todayCardColor === 'app' ? 'app' : 'sky',
    bg: c.glow[1],
    // Always white: the card sits on a coloured picture, and dark text on the
    // light colours (green, orange…) looked broken next to the other cards.
    fg: '#FFFFFF',
    ring: c.swatch[0],
    allDone,
  };
}

/** The card is de-emphasised after the day ends (the app replaces it next time it opens). */
export function activityStaleDate(day: DayKey) {
  return combine(day, '23:59');
}
