import { useSyncExternalStore } from 'react';

import { isDayKey, isTimeKey, toKey } from '@/lib/dates';
import { deviceUses24h } from '@/lib/i18n';
import { reportWriteError, storage, storageKey } from '@/lib/storage';

import { COUNTDOWN, FOLDER, GOAL, HABIT, NOTE, REMINDER, SESSION, SETTINGS, STATS, TASK, dayOrNull, days, isRec, safeLines, safeSteps, safeTimer, stampOrNull, strings, text, tidy, weekdays, type Rec } from './safeData';
import { clearSnapshots, dailySnapshotDue, dropOldestSnapshot, saveSnapshot, type SnapshotReason } from './snapshots';
import { DEFAULT_ITEM_COLOR } from '@/theme/colors';
import { DEFAULT_FONTS, OLD_DEFAULT_FONTS } from '@/theme/fontDefaults';

import { DEFAULT_GOAL_FOLDERS, DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, MAIN_GOAL_FOLDER, type AppState, type GoalFolder, type Task } from './types';

/**
 * Tiny local-first store. State lives in memory, every slice is persisted to
 * its own storage key (debounced). Screens read with `useStore(selector)` and
 * write through the action modules in `src/store/actions/*`.
 */

const SCHEMA_VERSION = 14;
type Slice = Exclude<keyof AppState, 'hydrated'>;
const SLICES: Slice[] = ['tasks', 'habits', 'countdowns', 'settings', 'stats', 'timer', 'sessions', 'goals', 'goalFolders', 'lists', 'reminders', 'notes'];

/** Settings before anything is chosen. The clock starts as the phone's own; a saved choice always wins over it. */
const freshSettings = (): AppState['settings'] => ({ ...DEFAULT_SETTINGS, use24h: deviceUses24h() });

function initialState(hydrated: boolean): AppState {
  return {
    hydrated,
    tasks: [],
    habits: [],
    countdowns: [],
    settings: freshSettings(),
    stats: DEFAULT_STATS,
    timer: DEFAULT_TIMER,
    sessions: [],
    goals: [],
    goalFolders: DEFAULT_GOAL_FOLDERS,
    lists: DEFAULT_LISTS,
    reminders: [],
    notes: [],
  };
}

let state: AppState = initialState(false);

const listeners = new Set<() => void>();
const dirty = new Set<Slice>();
/**
 * Slices whose saved copy couldn't be read (storage failed even after retries).
 * They are never written until a read succeeds, so a hiccup at launch can't
 * replace someone's saved progress with an empty list.
 */
const blocked = new Set<Slice>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let retryDelay = 0;
let flushing: Promise<void> | null = null;

const problemListeners = new Set<(problem: 'unreadable') => void>();

/** Hear about saved data that couldn't be loaded (the app says so instead of looking empty). */
export function onLoadProblem(fn: (problem: 'unreadable') => void) {
  problemListeners.add(fn);
  // Loading happens before the screens (and their listeners) appear.
  if (state.hydrated && blocked.size) setTimeout(() => fn('unreadable'), 0);
  return () => {
    problemListeners.delete(fn);
  };
}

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

function scheduleFlush(delay = 250) {
  if (!state.hydrated) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flush().catch(() => {});
  }, delay);
}

/**
 * Save pending changes now. Called a moment after each change, and right away
 * when the app goes to the background or the page is hidden.
 *
 * A slice stays "unsaved" until its write succeeds: failed saves are retried
 * (sooner at first, then every 30 seconds) instead of being forgotten.
 */
export async function flush(): Promise<void> {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  if (!state.hydrated) return;
  // One save at a time, so an older copy can never land after a newer one.
  while (flushing) await flushing;
  if (!dirty.size && !blocked.size) return;
  flushing = (async () => {
    if (blocked.size) await retryBlocked();
    const slices = [...dirty].filter((s) => !blocked.has(s));
    slices.forEach((s) => dirty.delete(s));
    const write = async (s: Slice) => (await storage.write(s, state[s], { quiet: true })) || ((await dropOldestSnapshot()) && (await storage.write(s, state[s], { quiet: true })));
    const results = await Promise.all(slices.map(write));
    const failed = slices.filter((_, i) => !results[i]);
    // Only now, with restore points out of the way and still no room, say so.
    failed.forEach((s) => reportWriteError(s));
    failed.forEach((s) => dirty.add(s));
    if (failed.length || blocked.size) {
      retryDelay = Math.min(30_000, retryDelay ? retryDelay * 2 : 2_000);
      scheduleFlush(retryDelay);
    } else {
      retryDelay = 0;
    }
  })();
  try {
    await flushing;
  } finally {
    flushing = null;
  }
}

/** Try reading slices that failed at launch again; once one loads, merge in anything added meanwhile. */
async function retryBlocked() {
  for (const slice of [...blocked]) {
    const r = await storage.readSafely<unknown>(slice, 1);
    if (r.status === 'unavailable') continue;
    blocked.delete(slice);
    if (r.status === 'ok') {
      const saved = clean(slice, r.value);
      state = { ...state, [slice]: Array.isArray(saved) ? mergeRecords(saved as unknown as Rec[], state[slice] as unknown as Rec[]) : dirty.has(slice) ? state[slice] : saved };
      dirty.add(slice);
      listeners.forEach((l) => l());
    }
  }
}

let hydrating: Promise<void> | null = null;

/** Load saved data. Safe to call more than once. */
export function hydrate(): Promise<void> {
  if (state.hydrated) return Promise.resolve();
  hydrating ??= load().finally(() => {
    hydrating = null;
  });
  return hydrating;
}

async function load() {
  const v = await storage.readSafely<number>('schemaVersion');
  const savedVersion = v.status === 'ok' && typeof v.value === 'number' ? v.value : SCHEMA_VERSION;
  const reads = await Promise.all(SLICES.map((s) => storage.readSafely<unknown>(s)));
  const saved: Partial<Record<Slice, unknown>> = {};
  SLICES.forEach((s, i) => {
    const r = reads[i];
    if (r.status === 'ok') saved[s] = r.value;
    if (r.status === 'unavailable') blocked.add(s);
  });

  // An update is about to change how data is stored: keep a copy of it as it was.
  if (savedVersion < SCHEMA_VERSION && hasProgress(saved)) {
    await snapshot('before-update', backupJson(saved, savedVersion), saved);
  }

  let next: AppState;
  try {
    next = fromSaved(savedVersion, saved);
  } catch (e) {
    // Should never happen (fromSaved tolerates any shape), but if it does, show
    // an empty app without saving anything over the data that's there.
    console.warn('[store] could not load saved data', e);
    SLICES.forEach((s) => blocked.add(s));
    next = initialState(true);
  }
  state = next;
  // v6 added `order` to habits and goals: save it (blocked slices are still never written).
  if (savedVersion < 6) (['habits', 'goals'] as const).forEach((sl) => !blocked.has(sl) && dirty.add(sl));
  // v7 gave countdowns an explicit repeat and alert: save that too.
  if (savedVersion < 7 && !blocked.has('countdowns')) dirty.add('countdowns');
  // v8 put every goal in a folder: save that, and the folder list.
  if (savedVersion < 8) (['goals', 'goalFolders'] as const).forEach((sl) => !blocked.has(sl) && dirty.add(sl));
  // v10 moved the old standard fonts to Modern: save the settings.
  if (savedVersion < 10 && saved.settings !== undefined && !blocked.has('settings')) dirty.add('settings');
  // Never lower the version: an older build (e.g. a rolled-back update) mustn't
  // mark newer data as old.
  if ((savedVersion < SCHEMA_VERSION || v.status === 'missing') && !blocked.size) await storage.write('schemaVersion', SCHEMA_VERSION, { quiet: true });
  listeners.forEach((l) => l());
  if (blocked.size) {
    problemListeners.forEach((fn) => fn('unreadable'));
    scheduleFlush(2_000);
  }
  // Changes made before loading finished (rare) are saved now.
  if (dirty.size) scheduleFlush();
  await takeDailySnapshot();
}

/** Something worth protecting: any record the person made (settings alone don't count). */
function hasProgress(saved: Partial<Record<Slice, unknown>>) {
  return (['tasks', 'habits', 'countdowns', 'sessions', 'goals', 'reminders', 'notes'] as const).some((s) => Array.isArray(saved[s]) && (saved[s] as unknown[]).length > 0);
}

function backupJson(data: Partial<Record<Slice, unknown>>, schemaVersion = SCHEMA_VERSION) {
  return JSON.stringify({ app: BACKUP_APP, schemaVersion, exportedAt: new Date().toISOString(), data });
}

const live = (v: unknown) => (Array.isArray(v) ? v.filter((r) => isRec(r) && !r.deletedAt).length : 0);

function snapshot(reason: SnapshotReason, json: string, data: Partial<Record<Slice, unknown>>) {
  return saveSnapshot(json, { reason, tasks: live(data.tasks), habits: live(data.habits) });
}

/**
 * Keep a daily restore point. Skipped while there's nothing to protect, so a
 * problem that empties the app can't push out the good copies.
 */
export async function takeDailySnapshot() {
  if (!state.hydrated || blocked.size) return;
  const data = currentData();
  if (!hasProgress(data) || !(await dailySnapshotDue())) return;
  await snapshot('daily', backupJson(data), data);
}

/**
 * What an automatic iCloud backup saves, or null when nothing should be saved:
 * still loading, some data couldn't be read (so a backup would be missing it),
 * or nothing has been made yet (so an empty app never replaces a good backup).
 */
export function backupForCloud(): { json: string; tasks: number; habits: number } | null {
  if (!state.hydrated || blocked.size) return null;
  const data = currentData();
  if (!hasProgress(data)) return null;
  return { json: backupJson(data), tasks: live(data.tasks), habits: live(data.habits) };
}

function currentData() {
  const data: Partial<Record<Slice, unknown>> = {};
  for (const s of SLICES) data[s] = state[s];
  return data;
}

/** Same record (by id) in two copies: keep whichever was changed last. */
function mergeRecords(a: Rec[], b: Rec[]): Rec[] {
  const byId = new Map<string, Rec>();
  for (const r of [...a, ...b]) {
    const id = r.id as string;
    const prev = byId.get(id);
    if (!prev || (Number(r.updatedAt) || 0) >= (Number(prev.updatedAt) || 0)) byId.set(id, r);
  }
  return [...byId.values()];
}

/** One saved slice, checked the same way as at launch. */
function clean(slice: Slice, value: unknown): AppState[Slice] {
  return fromSaved(SCHEMA_VERSION, { [slice]: value })[slice];
}

/**
 * Web: another tab or window of the app saved a change. Take it in, so this
 * tab's next save doesn't write its older copy over it. Edits made here that
 * aren't saved yet are kept: records are merged, newest change wins.
 */
export function receiveExternalChange(key: string | null, newValue: string | null) {
  if (!state.hydrated || !key) return;
  const slice = SLICES.find((s) => storageKey(s) === key);
  if (!slice || newValue == null) return;
  let value: unknown;
  try {
    value = JSON.parse(newValue);
  } catch {
    return;
  }
  const incoming = clean(slice, value);
  const mine = state[slice];
  const next = Array.isArray(incoming) && Array.isArray(mine) ? (dirty.has(slice) ? mergeRecords(incoming as unknown as Rec[], mine as unknown as Rec[]) : incoming) : dirty.has(slice) ? mine : incoming;
  state = { ...state, [slice]: next };
  listeners.forEach((l) => l());
}

/** Deleted items stay this long (for undo and, later, sync) before they're cleared out. */
const KEEP_DELETED_MS = 30 * 86_400_000;

/**
 * Records from storage or a backup file: drops anything that isn't a record
 * with an id, fills the fields screens rely on, and clears long-deleted items.
 * A damaged or hand-edited backup then can't crash the app (see safeData.ts).
 */
function records<T>(v: unknown, fill: (r: Rec, createdAt: number) => Rec, now = Date.now()): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  for (const r of v) {
    if (!isRec(r) || typeof r.id !== 'string') continue;
    if (typeof r.deletedAt === 'number' && now - r.deletedAt > KEEP_DELETED_MS) continue;
    const createdAt = stampOrNull(r.createdAt) ?? now;
    out.push({
      ...fill(r, createdAt),
      createdAt,
      updatedAt: stampOrNull(r.updatedAt) ?? createdAt,
      ...(r.deletedAt !== undefined ? { deletedAt: stampOrNull(r.deletedAt) } : {}),
    } as T);
  }
  return out;
}
/** The day a record is for. One that's damaged goes on the day it was made. */
const dayOf = (v: unknown, createdAt: number) => dayOrNull(v) ?? toKey(new Date(createdAt));

/**
 * The profile picture is shown as an image, so only accept what the app itself
 * makes (a small photo kept as a data URI, a local file, or an emoji). A backup
 * file can't point it at a web address that would be fetched (and could track)
 * every time the app opens.
 */
function safeSettings(s: AppState['settings']): AppState['settings'] {
  // Jet was removed as a night background (almost the same as Black): it's now Black.
  if ((s.nightBackground as string) === 'jet') s = { ...s, nightBackground: 'black' };
  const a = typeof s.avatar === 'string' ? s.avatar : '';
  const ok = a === '' || /^data:image\/(png|jpe?g|webp|gif);base64,/.test(a) || a.startsWith('file:') || (a.length <= 16 && !/[:/]/.test(a));
  return ok ? s : { ...s, avatar: '' };
}

/** Saved slices → full state, merged with defaults so newly added fields get sensible values. */
function fromSaved(version: number, saved: Partial<Record<Slice, unknown>>): AppState {
  const obj = (v: unknown): Rec => (isRec(v) ? v : {});
  const lists = records<AppState['lists'][number]>(saved.lists, (r) => ({ ...tidy(r, {}), name: text(r.name), icon: text(r.icon), type: r.type === 'groceries' || r.type === 'standard' ? r.type : undefined }));
  const goalFolders = withMainFolder(records<AppState['goalFolders'][number]>(saved.goalFolders, (r) => ({ ...tidy(r, FOLDER), name: text(r.name) })));
  return migrate(version, {
    hydrated: true,
    tasks: records(saved.tasks, (r, createdAt) => {
      const date = dayOf(r.date, createdAt);
      // Ticks on a day that had to be put right move with it.
      const ticks = (v: unknown) => days(strings(v).map((x) => (x === r.date ? date : x)));
      return {
        ...tidy(r, TASK),
        title: text(r.title),
        date,
        completedDates: ticks(r.completedDates),
        ...(r.skippedDates !== undefined ? { skippedDates: ticks(r.skippedDates) } : {}),
        ...(r.missedDates !== undefined ? { missedDates: ticks(r.missedDates) } : {}),
        ...safeRepeat(r.repeat, r.repeatDays),
        ...(r.reminder === undefined ? { reminder: null } : {}),
      };
    }),
    habits: records(saved.habits, (r) => ({
      timesPerWeek: 1,
      color: DEFAULT_ITEM_COLOR,
      ...tidy(r, HABIT),
      name: text(r.name),
      icon: text(r.icon),
      frequency: r.frequency === 'weekly' ? 'weekly' : 'daily',
      history: days(r.history),
    })),
    countdowns: records(saved.countdowns, (r, createdAt) =>
      safeCountdown({ color: DEFAULT_ITEM_COLOR, ...tidy(r, COUNTDOWN), title: text(r.title), date: dayOf(r.date, createdAt), category: text(r.category), icon: text(r.icon) }),
    ),
    settings: safeSettings({ ...freshSettings(), ...tidy(obj(saved.settings), SETTINGS) }),
    stats: { ...DEFAULT_STATS, ...tidy(obj(saved.stats), STATS) },
    timer: { ...DEFAULT_TIMER, ...safeTimer(obj(saved.timer)) },
    sessions: records(saved.sessions, (r, createdAt) => ({ label: '', minutes: 0, ...tidy(r, SESSION), day: dayOf(r.day, createdAt) })),
    goals: records(saved.goals, (r) => ({
      kind: 'steps',
      color: DEFAULT_ITEM_COLOR,
      ...tidy(r, GOAL),
      title: text(r.title),
      icon: text(r.icon),
      steps: safeSteps(r.steps),
      ...(r.folderId !== undefined ? { folderId: text(r.folderId) || MAIN_GOAL_FOLDER } : {}),
    })),
    goalFolders,
    lists: lists.length ? lists : DEFAULT_LISTS,
    reminders: records(saved.reminders, (r) => ({ ...tidy(r, REMINDER), title: text(r.title), listId: text(r.listId), done: !!r.done })),
    notes: records(saved.notes, (r, createdAt) => ({ ...tidy(r, NOTE), title: text(r.title), lines: safeLines(r.lines), editedAt: stampOrNull(r.editedAt) ?? createdAt })),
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
  return backupJson(currentData());
}

/** Larger than any real backup; refuse instead of freezing the app on a wrong file. */
const MAX_BACKUP_CHARS = 25_000_000;

/**
 * Replace everything with a backup. Throws if the file isn't a Do It backup.
 * Returns a short summary of what came back.
 */
export async function restoreAll(json: string) {
  let parsed: { app?: string; schemaVersion?: number; data?: Partial<Record<Slice, unknown>> };
  if (typeof json !== 'string' || json.length > MAX_BACKUP_CHARS) throw new NotABackupError();
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new NotABackupError();
  }
  if (parsed?.app !== BACKUP_APP || !isRec(parsed.data)) throw new NotABackupError();
  const next = fromSaved(typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : SCHEMA_VERSION, parsed.data);
  // Keep what's here now as a restore point, so restoring the wrong file can be undone.
  const before = currentData();
  if (state.hydrated && !blocked.size && hasProgress(before)) await snapshot('before-restore', backupJson(before), before);
  state = next;
  blocked.clear();
  SLICES.forEach((s) => dirty.add(s));
  await flush();
  await storage.write('schemaVersion', SCHEMA_VERSION, { quiet: true });
  listeners.forEach((l) => l());
  return { tasks: state.tasks.filter((t) => !t.deletedAt).length, habits: state.habits.filter((h) => !h.deletedAt).length };
}

/**
 * Data shape changes, oldest first. v2–v5 only added slices with defaults.
 * v6: habits and goals get an `order` (for long-press reordering), taken from
 * the order they were already shown in. Nothing else changes.
 * v7: countdowns can have a subtitle, time, end date, repeat and alert (all
 * optional). Existing ones are set to "doesn't repeat" and "no alert", so
 * nothing about them changes and they don't start sending notifications.
 * v8: goals live in folders (e.g. "2027", "Gym"). Every existing goal goes into
 * the main "Goals" folder, which is always there; nothing else changes.
 * v10: Modern (Inter) is the standard font. Anyone still on the old standard
 * fonts moves to it; fonts someone picked themselves stay as they are. Only the
 * three font settings can change, nothing else.
 */
function migrate(from: number, s: AppState): AppState {
  let next = s;
  if (from < 6) next = { ...next, habits: withOrder(next.habits), goals: withOrder(next.goals) };
  if (from < 7) next = { ...next, countdowns: next.countdowns.map((c) => ({ ...c, repeat: c.repeat ?? 'none', alert: c.alert ?? null })) };
  if (from < 8) next = { ...next, goals: next.goals.map((g) => (g.folderId ? g : { ...g, folderId: MAIN_GOAL_FOLDER })) };
  // v9 lets a task repeat on chosen weekdays (repeat 'days' + repeatDays). Older
  // tasks keep their repeat as it was, so nothing changes for them.
  if (from < 10) {
    const st = next.settings;
    const old = st.logoFont === OLD_DEFAULT_FONTS.logo && st.displayFont === OLD_DEFAULT_FONTS.display && st.textFont === OLD_DEFAULT_FONTS.text;
    if (old) next = { ...next, settings: { ...st, logoFont: DEFAULT_FONTS.logo, displayFont: DEFAULT_FONTS.display, textFont: DEFAULT_FONTS.text } };
  }
  // v11 adds missedDates to tasks (optional, starts empty): nothing to change.
  // v12 adds tasks' pushedBack and stats' earlyDays, plannedAheadDays, promiseDay and summitShownAt
  // for milestones (all optional, counted from now on): nothing to change.
  // v13 adds an icon to tasks (optional): plans from before have none, nothing to change.
  // v14 adds alertClosedAt to tasks (optional): no alert has been closed yet, nothing to change.
  return next;
}

/**
 * A task's repeat as saved. A repeat this build doesn't know stays as it is (it
 * just shows on its start day here); chosen days that are missing or damaged
 * fall back to repeating weekly, so the task keeps repeating.
 */
function safeRepeat(repeat: unknown, repeatDays: unknown): { repeat: Task['repeat']; repeatDays?: number[] } {
  if (repeat == null) return { repeat: 'none' };
  if (repeat !== 'days') return { repeat: (typeof repeat === 'string' ? repeat : 'none') as Task['repeat'] };
  const days = weekdays(repeatDays);
  return days.length ? { repeat: 'days', repeatDays: days } : { repeat: 'weekly' };
}

/**
 * The main folder is always there and never deleted, so every goal has a home.
 * If it's missing (older data, a damaged file) or was deleted, it comes back.
 */
function withMainFolder(folders: GoalFolder[]): GoalFolder[] {
  const main = folders.find((f) => f.id === MAIN_GOAL_FOLDER);
  if (!main) return [...DEFAULT_GOAL_FOLDERS, ...folders];
  if (main.deletedAt) return folders.map((f) => (f.id === MAIN_GOAL_FOLDER ? { ...f, deletedAt: null } : f));
  return folders;
}

const REPEATS = ['none', 'weekly', 'monthly', 'yearly'] as const;

/** Drops any new countdown field that isn't valid, keeping the countdown itself. */
export function safeCountdown<T extends Record<string, unknown> & { date: string }>(r: T): T {
  const out: Record<string, unknown> = { ...r };
  if (out.subtitle !== undefined && typeof out.subtitle !== 'string') delete out.subtitle;
  if (out.time != null && !isTimeKey(out.time)) delete out.time;
  if (out.endDate != null && !(isDayKey(out.endDate) && out.endDate > r.date)) delete out.endDate;
  if (out.repeat !== undefined && !REPEATS.includes(out.repeat as never)) out.repeat = 'none';
  if (out.alert != null && !(typeof out.alert === 'number' && out.alert >= 0 && out.alert <= 366)) out.alert = null;
  return out as T;
}

/** Give records without an `order` one after the others, keeping their current order. */
export function withOrder<T extends { order?: number }>(items: T[]): T[] {
  let top = Math.max(-1, ...items.map((r) => (typeof r.order === 'number' && Number.isFinite(r.order) ? r.order : -1)));
  if (items.every((r) => typeof r.order === 'number')) return items;
  return items.map((r) => (typeof r.order === 'number' && Number.isFinite(r.order) ? r : { ...r, order: ++top }));
}

/** Set when iCloud backup is switched off (src/lib/cloudBackup.ts). Outlives "Erase everything". */
export const CLOUD_OFF_KEY = 'cloudBackup:off';

/**
 * Danger zone: wipe everything, restore points included (Settings → Erase
 * everything, after the person confirms it). The only path that removes saved
 * progress on purpose.
 */
export async function resetAll() {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  if (flushing) await flushing.catch(() => {});
  dirty.clear();
  blocked.clear();
  await Promise.all(SLICES.map((s) => storage.remove(s)));
  await clearSnapshots();
  await storage.remove('schemaVersion').catch(() => {});
  // Someone who turned iCloud backup off didn't ask for it to come back on.
  const cloudOff = await storage.read(CLOUD_OFF_KEY, false);
  await storage.removeAll().catch(() => {});
  if (cloudOff) await storage.write(CLOUD_OFF_KEY, true, { quiet: true });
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
