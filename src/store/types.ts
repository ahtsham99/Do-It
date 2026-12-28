import type { DayKey, TimeKey } from '@/lib/dates';
import type { SyncMeta } from '@/lib/storage';
import { DEFAULT_FONTS } from '@/theme/fontDefaults';

export type Persona = 'student' | 'professional' | 'athlete' | 'other' | 'parent' | 'creative' | 'founder' | 'freelancer' | 'teacher' | 'healthcare' | 'jobseeker' | 'retired';

/** `days`: on the weekdays listed in Task.repeatDays. */
export type Repeat = 'none' | 'daily' | 'weekdays' | 'weekly' | 'monthly' | 'days';

/** Minutes before the task time. `null` = no reminder. */
export type ReminderOffset = number | null;

export interface Task extends SyncMeta {
  title: string;
  notes?: string;
  date: DayKey;
  time?: TimeKey | null;
  /** Length in minutes (shown as a block on the timeline). */
  duration?: number | null;
  reminder: ReminderOffset;
  repeat: Repeat;
  /** With repeat `days`: which weekdays, 0 = Sunday … 6 = Saturday. */
  repeatDays?: number[];
  /** Non-repeating: the single completion date. Repeating: one entry per finished occurrence. */
  completedDates: DayKey[];
  /** Occurrences of a repeating task the user removed ("delete this one"). */
  skippedDates?: DayKey[];
  /**
   * Days the user said they missed it (swipe left → Missed, or Missed on the
   * Due now card). Like completedDates: the task's own date for a one-off,
   * one entry per missed occurrence for a repeating task. A missed occurrence
   * is closed (no more nudges) and counts in "missed this week".
   */
  missedDates?: DayKey[];
  /** Snoozed reminder: show/notify again at this epoch ms. */
  snoozedUntil?: number | null;
  /** Relentless: when "I'm on it" was tapped (epoch ms). Stops that day's follow-ups. */
  startedAt?: number | null;
  /**
   * When its Due now alert was closed with ✕ (epoch ms). Alerts that had gone
   * off by then stay away; the next one (another day, a new time, the end of a
   * snooze) shows again. From v14.
   */
  alertClosedAt?: number | null;
  /** Optional colour, shown on the timeline and week. */
  color?: string | null;
  /** Optional icon beside the title (emoji, line icon name or "3d:" and an emoji for a glossy one). From v13. */
  icon?: string | null;
  /** One-off plans: times it was moved to a later day (for the "Finally did it" milestone). Counted from v12. */
  pushedBack?: number;
}

/** A list of things to remember (e.g. "Reminders", "Groceries"). */
export interface ReminderList extends SyncMeta {
  name: string;
  icon: string;
  /** Grocery lists group items by aisle. Unset: guessed from the name and icon. */
  type?: 'groceries' | 'standard';
}

/**
 * Something to remember — not a scheduled plan. Optionally alerts at a time.
 * e.g. "Call dentist for mum", "Milk".
 */
export interface ReminderItem extends SyncMeta {
  listId: string;
  title: string;
  notes?: string;
  done: boolean;
  doneAt?: number | null;
  /** Epoch ms to alert at, or null for no alert. */
  remindAt?: number | null;
  snoozedUntil?: number | null;
  /** Relentless: when "I'm on it" was tapped (epoch ms). Stops the follow-ups. */
  startedAt?: number | null;
  /** Flagged items stay at the top of the list. */
  flagged?: boolean;
  /** Shopping lists: the aisle you chose for it (otherwise it's guessed from the name). */
  aisle?: string | null;
}

export type HabitFrequency = 'daily' | 'weekly';

export interface Habit extends SyncMeta {
  name: string;
  icon: string;
  color: string;
  frequency: HabitFrequency;
  /** For weekly habits: how many times per week counts as success. */
  timesPerWeek: number;
  history: DayKey[];
  archived?: boolean;
  /** Optional goal this habit helps with. */
  goalId?: string | null;
  /** How many times a day counts as done (e.g. 8 glasses of water). Default 1. */
  perDay?: number;
  /** Partial progress per day, for habits with perDay > 1. */
  counts?: Record<DayKey, number>;
  /** Position in lists (smaller first). Set by long-press and drag. */
  order?: number;
}

export type GoalKind = 'steps' | 'number';

export interface GoalStep {
  id: string;
  title: string;
  doneAt?: number | null;
}

/**
 * A bigger outcome ("Run a 5K", "Read 12 books"). Progress comes from small
 * steps or from a number, so it can be broken into pieces you can start today.
 */
export interface Goal extends SyncMeta {
  title: string;
  why?: string;
  icon: string;
  color: string;
  kind: GoalKind;
  targetDate?: DayKey | null;
  steps: GoalStep[];
  target?: number;
  current?: number;
  unit?: string;
  completedAt?: number | null;
  /** Position in lists (smaller first). Set by long-press and drag. */
  order?: number;
  /** The folder it's kept in (e.g. "2027", "Gym"). Missing = the main Goals folder. */
  folderId?: string;
}

/** A folder of goals, e.g. "2027" or "Gym". */
export interface GoalFolder extends SyncMeta {
  name: string;
  /** Position in the folder menu (smaller first). */
  order?: number;
}

export type CountdownRepeat = 'none' | 'weekly' | 'monthly' | 'yearly';

export interface Countdown extends SyncMeta {
  title: string;
  /** Optional second line, e.g. "Flight BA123" or "Mum's 60th". */
  subtitle?: string;
  /** Start day. For a repeating countdown, the first occurrence. */
  date: DayKey;
  /** Optional start time (HH:mm). */
  time?: TimeKey | null;
  /** Optional last day, for things that span days (a holiday, a festival). */
  endDate?: DayKey | null;
  /** Comes round again after it passes (birthdays, anniversaries). Missing = 'none'. */
  repeat?: CountdownRepeat;
  /** Alert this many days before (0 = on the day). null/missing = no alert. */
  alert?: number | null;
  category: string;
  icon: string;
  color: string;
  notes?: string;
}

/** One line of a note: a paragraph, or a checklist item you can tick. */
export interface NoteLine {
  id: string;
  kind: 'text' | 'check';
  text: string;
  done?: boolean;
}

/** Free-form notes: recipes, lists, ideas — things that aren't plans. */
export interface Note extends SyncMeta {
  title: string;
  lines: NoteLine[];
  color?: string | null;
  pinned?: boolean;
  /** Last time the words changed (ticking from the list doesn't count), for sorting. */
  editedAt: number;
}

export type TimerMode = 'focus' | 'break';

/** The one live timer. Running timers store an end time so they survive the app closing. */
export interface TimerState {
  status: 'idle' | 'running' | 'paused';
  mode: TimerMode;
  /** Planned length in seconds. */
  durationSec: number;
  /** When running: epoch ms when it finishes. */
  endsAt: number | null;
  /** When paused: seconds left. */
  remainingSec: number;
  startedAt: number | null;
  label: string;
  taskId?: string | null;
  habitId?: string | null;
  /** Focus rounds: total planned and the current one (1-based). */
  rounds?: number;
  round?: number;
  /** Length of each focus round, in minutes. */
  roundMinutes?: number;
  /**
   * Stopwatch: counts up instead of down. `durationSec` is only a safety cap
   * (the session finishes on its own there); time shown is the time elapsed.
   * Optional and absent on older saved timers, which count down as before.
   */
  countUp?: boolean;
}

/** A finished (or abandoned) focus session, kept for history and stats. */
export interface FocusSession extends SyncMeta {
  mode: TimerMode;
  label: string;
  plannedMin: number;
  /** Minutes actually focused. */
  minutes: number;
  completed: boolean;
  day: DayKey;
  taskId?: string | null;
  habitId?: string | null;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type Tone = 'gentle' | 'balanced' | 'savage';
export type Plan = 'free' | 'premium';

export interface Settings {
  onboarded: boolean;
  persona: Persona | null;
  /** Your own description, when none of the options fit (persona is 'other'). */
  personaLabel: string;
  name: string;
  theme: ThemePreference;
  tone: Tone;
  notificationsEnabled: boolean;
  dailyPromptTime: TimeKey;
  /** The morning "Plan your day" nudge (for today). Off only when set to false. */
  morningPlanOn?: boolean;
  /** The night "Plan your day for tomorrow" nudge, at planTomorrowTime. */
  planTomorrowOn: boolean;
  planTomorrowTime: TimeKey;
  /** iOS: the colour "Today" card on the Lock Screen (Live Activity). Off only when false. */
  todayCardOn?: boolean;
  /** iOS: the Today card's colour: 'default' follows the sky (the default), 'app' uses the app colour. */
  todayCardColor?: 'default' | 'app';
  eveningCheckTime: TimeKey;
  weekStartsOn: 0 | 1;
  use24h: boolean;
  plan: Plan;
  focusMinutes: number;
  breakMinutes: number;
  /** Font ids from src/theme/fonts.ts. */
  displayFont: string;
  textFont: string;
  logoFont: string;
  /** Focus sound id (src/features/focus/sounds). */
  focusSound: string;
  /** Night-mode glow colour (src/theme/colors.ts NIGHT_COLORS). */
  nightColor: 'forest' | 'ember' | 'electric' | 'violet' | 'mono' | 'ruby' | 'ocean' | 'pine' | 'plum' | 'sunset' | 'graphite' | 'slate' | 'lavender' | 'custom';
  /** Used when nightColor is 'custom'. */
  customColor: string;
  dayBackground: 'paper' | 'sand' | 'latte' | 'peach' | 'blush';
  nightBackground: 'black' | 'matte' | 'navy';
  /** Home-screen widgets: filled with the app colour ('colour', the default) or the app background with colour accents ('theme'). */
  widgetStyle?: 'theme' | 'colour';
  /** Full-colour widgets: soft 'shaded' gradient (the default) or a 'flat' fill. */
  widgetFinish?: 'shaded' | 'flat';
  /** Profile picture: a photo (data URI), an emoji, or '' for initials. */
  avatar: string;
  /** "Your why", shown on Today when you're behind. */
  why: string;
  /** How the Today page looks (the Display sheet). */
  display: PlanDisplay;
  /** 'system' follows the phone, or a code from src/lib/i18n LANGUAGES. */
  language: string;
  /** Show the full-screen "Day done" moment when the last plan of the day is ticked. */
  celebrateDay: boolean;
  /** Aisles you chose for grocery items, by item name, so the next one goes there too. */
  aisleMemory: Record<string, string>;
}

export interface PlanDisplay {
  layout: 'day' | 'week' | 'month';
  showCompleted: boolean;
  showFreeTime: boolean;
  showHabits: boolean;
  showStats: boolean;
  showGoals: boolean;
  /** The week calendar on Today; folded away when false. */
  showWeek: boolean;
}

export const DEFAULT_DISPLAY: PlanDisplay = { layout: 'day', showCompleted: true, showFreeTime: true, showHabits: true, showStats: true, showGoals: true, showWeek: true };

export interface Stats {
  /** Days the user "showed up": planned their day or finished something. */
  activeDays: DayKey[];
  /** Days the user tapped through the daily plan prompt. */
  plannedDays: DayKey[];
  bestStreak: number;
  /** Days a plan was finished before 8am (from v12). */
  earlyDays?: DayKey[];
  /** Days you planned the next day (from v12). */
  plannedAheadDays?: DayKey[];
  /** The day the flame was held on the welcome screen (from v12). */
  promiseDay?: DayKey | null;
  /** When the full-screen Day 365 moment was shown (it shows once). */
  summitShownAt?: number | null;
  /** The last day the "Day done" moment was shown (once a day at most). */
  celebratedDay?: DayKey | null;
}

export interface AppState {
  hydrated: boolean;
  tasks: Task[];
  habits: Habit[];
  countdowns: Countdown[];
  settings: Settings;
  stats: Stats;
  timer: TimerState;
  sessions: FocusSession[];
  goals: Goal[];
  goalFolders: GoalFolder[];
  lists: ReminderList[];
  reminders: ReminderItem[];
  notes: Note[];
}

export const DEFAULT_SETTINGS: Settings = {
  onboarded: false,
  persona: null,
  personaLabel: '',
  name: '',
  theme: 'system',
  tone: 'balanced',
  notificationsEnabled: false,
  dailyPromptTime: '08:00',
  planTomorrowOn: true,
  planTomorrowTime: '21:30',
  eveningCheckTime: '20:00',
  weekStartsOn: 1,
  use24h: false,
  plan: 'free',
  focusMinutes: 25,
  breakMinutes: 5,
  displayFont: DEFAULT_FONTS.display,
  textFont: DEFAULT_FONTS.text,
  logoFont: DEFAULT_FONTS.logo,
  nightColor: 'forest',
  customColor: '#2F8A5F',
  dayBackground: 'paper',
  nightBackground: 'black',
  avatar: '',
  why: '',
  display: DEFAULT_DISPLAY,
  language: 'system',
  celebrateDay: true,
  aisleMemory: {},
  focusSound: 'off',
};

export const DEFAULT_TIMER: TimerState = {
  status: 'idle',
  mode: 'focus',
  durationSec: 25 * 60,
  endsAt: null,
  remainingSec: 25 * 60,
  startedAt: null,
  label: '',
  taskId: null,
  habitId: null,
};

export const DEFAULT_STATS: Stats = { activeDays: [], plannedDays: [], bestStreak: 0 };

/** Starter lists. Fixed ids so they're the same on every device. */
export const INBOX_LIST = 'list_inbox';
export const DEFAULT_LISTS: ReminderList[] = [
  { id: INBOX_LIST, name: 'Reminders', icon: '🔔', createdAt: 0, updatedAt: 0 },
  { id: 'list_groceries', name: 'Groceries', icon: '🛒', createdAt: 0, updatedAt: 0 },
];

/** The main goals folder: always there, can be renamed but not deleted. Fixed id so it's the same on every device. */
export const MAIN_GOAL_FOLDER = 'gf_main';
export const DEFAULT_GOAL_FOLDERS: GoalFolder[] = [{ id: MAIN_GOAL_FOLDER, name: 'Goals', order: 0, createdAt: 0, updatedAt: 0 }];
