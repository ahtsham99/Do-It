import { useSyncExternalStore } from 'react';

import { storage } from '@/lib/storage';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState } from './types';

/**
 * Tiny local-first store. State lives in memory, every slice is persisted to
 * its own storage key (debounced). Screens read with `useStore(selector)` and
 * write through the action modules in `src/store/actions/*`.
 */

const SCHEMA_VERSION = 5;
type Slice = Exclude<keyof AppState, 'hydrated'>;
const SLICES: Slice[] = ['tasks', 'habits', 'countdowns', 'settings', 'stats', 'timer', 'sessions', 'goals', 'lists', 'reminders', 'notes'];

function initialState(hydrated: boolean): AppState {
  return {
    hydrated,
    tasks: [],
    habits: [],
    countdowns: [],
    settings: DEFAULT_SETTINGS,
    stats: DEFAULT_STATS,
    timer: DEFAULT_TIMER,
    sessions: [],
    goals: [],
    lists: DEFAULT_LISTS,
    reminders: [],
    notes: [],
  };
}

let state: AppState = initialState(false);

const listeners = new Set<() => void>();
const dirty = new Set<Slice>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;

export function getState() {
  return state;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setState(updater: (s: AppState) => Partial<AppState>) {
  const patch = updater(state);
  state = { ...state, ...patch };
  for (const key of Object.keys(patch) as (keyof AppState)[]) {
    if (key !== 'hydrated') dirty.add(key);
  }
  listeners.forEach((l) => l());
  scheduleFlush();
}

function scheduleFlush() {
  if (!state.hydrated) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(flush, 250);
}

/** Save pending changes now. Called when the app goes to the background or the page is hidden. */
export async function flush() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  const slices = [...dirty];
  dirty.clear();
  await Promise.all(slices.map((s) => storage.write(s, state[s])));
}

export async function hydrate() {
  if (state.hydrated) return;
  const version = await storage.read<number>('schemaVersion', SCHEMA_VERSION);
  const base = initialState(true);
  const [tasks, habits, countdowns, settings, stats, timer, sessions, goals, lists, reminders, notes] = await Promise.all([
    storage.read('tasks', base.tasks),
    storage.read('habits', base.habits),
    storage.read('countdowns', base.countdowns),
    storage.read('settings', base.settings),
    storage.read('stats', base.stats),
    storage.read('timer', base.timer),
    storage.read('sessions', base.sessions),
    storage.read('goals', base.goals),
    storage.read('lists', base.lists),
    storage.read('reminders', base.reminders),
    storage.read('notes', base.notes),
  ]);
  state = fromSaved(version, { tasks, habits, countdowns, settings, stats, timer, sessions, goals, lists, reminders, notes });
  await storage.write('schemaVersion', SCHEMA_VERSION);
  listeners.forEach((l) => l());
}

/** Deleted items stay this long (for undo and, later, sync) before they're cleared out. */
const KEEP_DELETED_MS = 30 * 86_400_000;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

/**
 * Records from storage or a backup file: drops anything that isn't a record
 * with an id, fills the fields screens rely on, and clears long-deleted items.
 * A damaged or hand-edited backup then can't crash the app.
 */
function records<T>(v: unknown, fill: (r: Rec) => Rec = (r) => r, now = Date.now()): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const r of v) {
    if (!isRec(r) || typeof r.id !== 'string') continue;
    if (typeof r.deletedAt === 'number' && now - r.deletedAt > KEEP_DELETED_MS) continue;
    const createdAt = typeof r.createdAt === 'number' ? r.createdAt : now;
    out.push({ ...fill(r), createdAt, updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : createdAt } as T);
  }
  return out;
}
const text = (v: unknown, d = '') => (typeof v === 'string' ? v : d);

/** Saved slices → full state, merged with defaults so newly added fields get sensible values. */
function fromSaved(version: number, saved: Partial<Record<Slice, unknown>>): AppState {
  const obj = <T,>(v: unknown) => (isRec(v) ? (v as Partial<T>) : {});
  const lists = records<AppState['lists'][number]>(saved.lists, (r) => ({ ...r, name: text(r.name), icon: text(r.icon) }));
  return migrate(version, {
    hydrated: true,
    tasks: records(saved.tasks, (r) => ({
      ...r,
      title: text(r.title),
      date: text(r.date),
      completedDates: strings(r.completedDates),
      ...(r.skippedDates !== undefined ? { skippedDates: strings(r.skippedDates) } : {}),
      repeat: r.repeat ?? 'none',
      reminder: typeof r.reminder === 'number' ? r.reminder : null,
    })),
    habits: records(saved.habits, (r) => ({
      ...r,
      name: text(r.name),
      icon: text(r.icon),
      color: text(r.color),
      frequency: r.frequency === 'weekly' ? 'weekly' : 'daily',
      timesPerWeek: typeof r.timesPerWeek === 'number' ? r.timesPerWeek : 1,
      history: strings(r.history),
      ...(r.counts !== undefined ? { counts: isRec(r.counts) ? r.counts : {} } : {}),
    })),
    countdowns: records(saved.countdowns, (r) => ({ ...r, title: text(r.title), date: text(r.date), category: text(r.category), icon: text(r.icon), color: text(r.color) })),
    settings: { ...DEFAULT_SETTINGS, ...obj<AppState['settings']>(saved.settings) },
    stats: { ...DEFAULT_STATS, ...obj<AppState['stats']>(saved.stats) },
    timer: { ...DEFAULT_TIMER, ...obj<AppState['timer']>(saved.timer) },
    sessions: records(saved.sessions, (r) => ({ ...r, minutes: typeof r.minutes === 'number' ? r.minutes : 0, day: text(r.day) })),
    goals: records(saved.goals, (r) => ({ ...r, title: text(r.title), icon: text(r.icon), color: text(r.color), steps: Array.isArray(r.steps) ? r.steps.filter(isRec) : [] })),
    lists: lists.length ? lists : DEFAULT_LISTS,
    reminders: records(saved.reminders, (r) => ({ ...r, title: text(r.title), listId: text(r.listId), done: !!r.done })),
    notes: records(saved.notes, (r) => ({
      ...r,
      title: text(r.title),
      lines: Array.isArray(r.lines) ? r.lines.filter(isRec).map((l) => ({ ...l, id: text(l.id), kind: l.kind === 'check' ? 'check' : 'text', text: text(l.text) })) : [],
      editedAt: typeof r.editedAt === 'number' ? r.editedAt : typeof r.createdAt === 'number' ? r.createdAt : 0,
    })),
  });
}

const BACKUP_APP = 'do-it';

/** Thrown by restoreAll when the chosen file isn't a Do It backup (the screen shows its own, translated, message). */
export class NotABackupError extends Error {
  constructor() {
    super('That file isn’t a Do It backup.');
    this.name = 'NotABackupError';
  }
}

/** Everything, as a backup file's contents. */
export function exportAll(): string {
  const data: Partial<Record<Slice, unknown>> = {};
  for (const s of SLICES) data[s] = state[s];
  return JSON.stringify({ app: BACKUP_APP, schemaVersion: SCHEMA_VERSION, exportedAt: new Date().toISOString(), data });
}

/**
 * Replace everything with a backup. Throws if the file isn't a Do It backup.
 * Returns a short summary of what came back.
 */
export async function restoreAll(json: string) {
  let parsed: { app?: string; schemaVersion?: number; data?: Partial<Record<Slice, unknown>> };
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new NotABackupError();
  }
  if (parsed?.app !== BACKUP_APP || !isRec(parsed.data)) throw new NotABackupError();
  state = fromSaved(parsed.schemaVersion ?? SCHEMA_VERSION, parsed.data);
  if (flushTimer) clearTimeout(flushTimer);
  dirty.clear();
  await Promise.all(SLICES.map((s) => storage.write(s, state[s])));
  await storage.write('schemaVersion', SCHEMA_VERSION);
  listeners.forEach((l) => l());
  return { tasks: state.tasks.filter((t) => !t.deletedAt).length, habits: state.habits.filter((h) => !h.deletedAt).length };
}

/** Hook for future data shape changes. v2–v5 only added slices with defaults. */
function migrate(_from: number, s: AppState): AppState {
  return s;
}

/** Danger zone: wipe everything (used by Settings → Erase everything). */
export async function resetAll() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  dirty.clear();
  await Promise.all(SLICES.map((s) => storage.remove(s)));
  state = initialState(true);
  listeners.forEach((l) => l());
}

/**
 * Subscribe to a slice. Selectors must return a stable reference (a slice or a
 * primitive) — derive filtered lists with `useMemo` in the component.
 */
export function useStore<T>(selector: (s: AppState) => T): T {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(state),
  );
}
