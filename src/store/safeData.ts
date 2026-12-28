import { isDayKey, isTimeKey, type DayKey, type TimeKey } from '@/lib/dates';
import { DEFAULT_ITEM_COLOR } from '@/theme/colors';

import { DEFAULT_SETTINGS, DEFAULT_TIMER } from './types';

/**
 * What saved data is allowed to look like.
 *
 * Storage, a backup file and another browser tab all hand over plain JSON,
 * which could hold anything: a damaged file, one edited by hand, or one made to
 * break the app. One wrong value (a date that isn't a date) used to leave every
 * screen blank. So each field is checked here, once, on its way in, and no
 * screen has to cope with it.
 *
 * A field that isn't what it should be goes back to something sensible. The
 * record itself always stays, and so do fields this build doesn't know (a newer
 * version may have saved them).
 */
export type Rec = Record<string, unknown>;
type Check = (v: unknown) => unknown;
type Checks = Record<string, Check>;

const DAY_MIN = 1440;
const YEAR_MIN = 366 * DAY_MIN;
/** Far above anything the app lets you set, and still a number that can be shown and drawn. */
const MANY = 1_000_000_000;

export const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
export const text = (v: unknown, d = '') => (typeof v === 'string' ? v : d);
export const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
export const days = (v: unknown): DayKey[] => (Array.isArray(v) ? v.filter(isDayKey) : []);
/** Days of the week in order, 0 = Sunday … 6 = Saturday, each once. */
export const weekdays = (v: unknown): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b) : [];

/** A real day, or null. The web's date box used to take six-digit years: the first four are the year that was meant. */
export function dayOrNull(v: unknown): DayKey | null {
  const d = typeof v === 'string' ? v.replace(/^(\d{4})\d{1,2}-/, '$1-') : v;
  return isDayKey(d) ? d : null;
}

/** A real time, or null. "Gym at 24" used to be saved as 24:00: the end of the day. */
export const timeOrNull = (v: unknown): TimeKey | null => (isTimeKey(v) ? v : v === '24:00' ? '23:59' : null);

/** The last moment that still leaves room to add days to it without running out of four-digit years. */
const LAST_MOMENT = Date.UTC(9999, 0, 1);
/** A moment (epoch ms) that can be shown and scheduled, or null. */
export const stampOrNull = (v: unknown): number | null => (typeof v === 'number' && v >= 0 && v <= LAST_MOMENT ? v : null);

const textOrNull: Check = (v) => (typeof v === 'string' ? v : null);
const maybeText: Check = (v) => (typeof v === 'string' ? v : undefined);
const yes: Check = (v) => !!v;
const maybeFlag: Check = (v) => (typeof v === 'boolean' ? v : undefined);
const oneOf =
  (known: string[], d: string): Check =>
  (v) =>
    known.includes(v as string) ? v : d;
/** A number, kept from `min` to `max`. `d` when it isn't a number at all. */
const num =
  (min: number, max: number, d?: number): Check =>
  (v) =>
    typeof v === 'number' && !Number.isNaN(v) ? Math.min(max, Math.max(min, v)) : d;
const colorOr =
  (d: string | null): Check =>
  (v) =>
    typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : d;
/** Only the entries that pass, e.g. counts kept by day. */
const entries =
  (ok: (key: string, v: unknown) => boolean): Check =>
  (v) =>
    isRec(v) ? Object.fromEntries(Object.entries(v).filter(([k, x]) => ok(k, x))) : {};

/**
 * A copy of a record with its fields checked. A field it doesn't have stays
 * away. JSON can also hold a field called "__proto__", which can make a copy
 * answer with somebody else's fields: that one is left out.
 */
export function tidy(r: Rec, checks: Checks): Rec {
  const out: Rec = Object.prototype.hasOwnProperty.call(r, '__proto__') ? Object.fromEntries(Object.entries(r).filter(([k]) => k !== '__proto__')) : { ...r };
  for (const field of Object.keys(checks)) {
    if (out[field] !== undefined) out[field] = checks[field](out[field]);
  }
  return out;
}

const order = num(-MANY, MANY);

export const TASK: Checks = {
  notes: text,
  time: timeOrNull,
  // Minutes. No plan is longer than its day.
  duration: (v) => (typeof v === 'number' && v > 0 ? Math.min(DAY_MIN, v) : null),
  reminder: (v) => (typeof v === 'number' && v >= 0 && v <= YEAR_MIN ? v : null),
  repeatDays: weekdays,
  snoozedUntil: stampOrNull,
  startedAt: stampOrNull,
  alertClosedAt: stampOrNull,
  color: colorOr(null),
  icon: (v) => text(v) || null,
  pushedBack: num(0, MANY, 0),
};

export const HABIT: Checks = {
  color: colorOr(DEFAULT_ITEM_COLOR),
  timesPerWeek: num(1, 7, 1),
  perDay: (v) => (typeof v === 'number' && v >= 1 ? Math.min(1000, Math.round(v)) : 1),
  counts: entries((day, n) => isDayKey(day) && typeof n === 'number' && n >= 0 && n <= MANY),
  goalId: textOrNull,
  archived: yes,
  order,
};

export const COUNTDOWN: Checks = { color: colorOr(DEFAULT_ITEM_COLOR), notes: text };

const STEP: Checks = { title: text, doneAt: stampOrNull };
export const GOAL: Checks = {
  why: text,
  color: colorOr(DEFAULT_ITEM_COLOR),
  kind: oneOf(['steps', 'number'], 'steps'),
  targetDate: dayOrNull,
  target: num(0, MANY * 1000, 0),
  current: num(0, MANY * 1000, 0),
  unit: text,
  completedAt: stampOrNull,
  order,
};
/** A goal's steps. Each needs an id of its own, or ticking one would tick them all. */
export const safeSteps = (v: unknown): Rec[] =>
  Array.isArray(v) ? v.filter(isRec).map((s, i) => ({ ...tidy(s, STEP), id: text(s.id) || `s_${i}`, title: text(s.title) })) : [];

export const FOLDER: Checks = { order };

export const REMINDER: Checks = {
  notes: text,
  doneAt: stampOrNull,
  remindAt: stampOrNull,
  snoozedUntil: stampOrNull,
  startedAt: stampOrNull,
  flagged: yes,
  aisle: textOrNull,
};

export const NOTE: Checks = { color: colorOr(null), pinned: yes };
const LINE: Checks = { done: yes };
export const safeLines = (v: unknown): Rec[] =>
  Array.isArray(v) ? v.filter(isRec).map((l) => ({ ...tidy(l, LINE), id: text(l.id), kind: l.kind === 'check' ? 'check' : 'text', text: text(l.text) })) : [];

/** Longer than any session: ten hours is the most you can set, and minutes can be added while it runs. */
const SESSION_MIN = 7 * DAY_MIN;
export const SESSION: Checks = {
  mode: oneOf(['focus', 'break'], 'focus'),
  label: text,
  plannedMin: num(0, SESSION_MIN, 0),
  minutes: num(0, SESSION_MIN, 0),
  completed: yes,
  taskId: textOrNull,
  habitId: textOrNull,
};

const d = DEFAULT_SETTINGS;
const time = (or: TimeKey): Check => (v) => timeOrNull(v) ?? or;
const DISPLAY: Checks = {
  layout: oneOf(['day', 'week', 'month'], d.display.layout),
  ...Object.fromEntries(Object.entries(d.display).filter(([, v]) => typeof v === 'boolean').map(([k, v]) => [k, (x: unknown) => (typeof x === 'boolean' ? x : v)])),
};

/**
 * Settings. A look or a font this build doesn't know stays as it is (the screens
 * show their usual one instead), so going back to an older build and forward
 * again doesn't lose what was picked. Everything else has to be usable.
 */
export const SETTINGS: Checks = {
  // The same kind of value as its default: words, yes or no, or a number.
  ...Object.fromEntries(Object.entries(d).map(([k, or]) => [k, (v: unknown) => (typeof v === typeof or ? v : or)])),
  persona: textOrNull,
  morningPlanOn: maybeFlag,
  todayCardOn: maybeFlag,
  todayCardColor: maybeText,
  widgetStyle: maybeText,
  widgetFinish: maybeText,
  dailyPromptTime: time(d.dailyPromptTime),
  planTomorrowTime: time(d.planTomorrowTime),
  eveningCheckTime: time(d.eveningCheckTime),
  weekStartsOn: (v) => (v === 0 ? 0 : 1),
  focusMinutes: num(1, 600, d.focusMinutes),
  breakMinutes: num(1, 600, d.breakMinutes),
  customColor: (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d.customColor),
  display: (v) => (isRec(v) ? tidy(v, DISPLAY) : d.display),
  aisleMemory: entries((_, aisle) => typeof aisle === 'string'),
  // Nothing sells Premium yet, so a file that says "premium" was edited by hand (see lib/premium).
  plan: () => 'free',
};

export const STATS: Checks = {
  activeDays: days,
  plannedDays: days,
  bestStreak: num(0, MANY, 0),
  earlyDays: days,
  plannedAheadDays: days,
  promiseDay: dayOrNull,
  summitShownAt: stampOrNull,
  celebratedDay: dayOrNull,
};

const TIMER: Checks = {
  status: oneOf(['idle', 'running', 'paused'], 'idle'),
  mode: oneOf(['focus', 'break'], 'focus'),
  durationSec: num(0, SESSION_MIN * 60, DEFAULT_TIMER.durationSec),
  endsAt: stampOrNull,
  remainingSec: num(0, SESSION_MIN * 60, 0),
  startedAt: stampOrNull,
  label: text,
  taskId: textOrNull,
  habitId: textOrNull,
  rounds: num(1, 100, 1),
  round: num(1, 100, 1),
  roundMinutes: num(1, 600),
  countUp: yes,
};
/** The live timer. One that says it's running but not until when could never end: it's stopped. */
export function safeTimer(v: Rec): Rec {
  const t = tidy(v, TIMER);
  return t.status === 'running' && !t.endsAt ? { ...t, status: 'idle', endsAt: null } : t;
}
