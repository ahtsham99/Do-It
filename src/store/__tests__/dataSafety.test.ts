import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { isDayKey, isTimeKey } from '@/lib/dates';
import type { StorageDriver } from '@/lib/storage';

type Store = typeof import('../store');
type Snapshots = typeof import('../snapshots');
type Storage = typeof import('@/lib/storage');

/** In-memory storage that can be told to fail, like a full or locked device. */
function makeDriver() {
  const mem = new Map<string, string>();
  const fail = { read: new Set<string>(), write: new Set<string>(), writeAll: false };
  const driver: StorageDriver = {
    getItem: async (k) => {
      if (fail.read.has(k)) throw new Error('read failed');
      return mem.get(k) ?? null;
    },
    setItem: async (k, v) => {
      if (fail.writeAll || fail.write.has(k)) throw new Error('quota');
      mem.set(k, v);
    },
    removeItem: async (k) => void mem.delete(k),
    getAllKeys: async () => [...mem.keys()],
  };
  return { mem, fail, driver };
}

/** A fresh copy of the store (as on app launch) over the given storage. */
function launch(driver: StorageDriver): { store: Store; snaps: Snapshots; storage: Storage } {
  let store!: Store;
  let snaps!: Snapshots;
  let storage!: Storage;
  /* eslint-disable @typescript-eslint/no-require-imports -- a fresh module copy per launch */
  jest.isolateModules(() => {
    storage = require('@/lib/storage');
    storage.setStorageDriver(driver);
    store = require('../store');
    snaps = require('../snapshots');
  });
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { store, snaps, storage };
}

const task = (id: string, extra: object = {}) => ({ id, title: id, date: '2026-12-01', completedDates: [], repeat: 'none', reminder: null, createdAt: 1, updatedAt: 1, ...extra });
const saved = (mem: Map<string, string>, key: string) => JSON.parse(mem.get(`doit:${key}`) ?? 'null');

describe('never losing saved progress', () => {
  let env: ReturnType<typeof makeDriver>;
  beforeEach(() => {
    env = makeDriver();
  });

  it('keeps a damaged slice aside instead of silently replacing it, and loads the rest', async () => {
    env.mem.set('doit:tasks', '{"broken');
    env.mem.set('doit:habits', JSON.stringify([{ id: 'h1', name: 'Read', history: [] }]));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().habits.map((h) => h.id)).toEqual(['h1']);
    const copies = [...env.mem.keys()].filter((k) => k.startsWith('doit:damaged:tasks:'));
    expect(copies).toHaveLength(1);
    expect(env.mem.get(copies[0])).toBe('{"broken');
  });

  it('never writes over a slice it could not read, and merges once it can', async () => {
    env.mem.set('doit:tasks', JSON.stringify([task('a'), task('b')]));
    env.fail.read.add('doit:tasks');
    const { store } = launch(env.driver);
    const problems: string[] = [];
    store.onLoadProblem((p) => problems.push(p));
    await store.hydrate();
    expect(problems).toEqual(['unreadable']);
    expect(store.getState().tasks).toEqual([]);

    // Something added while the saved copy is out of reach…
    store.setState((s) => ({ tasks: [...s.tasks, task('c') as never] }));
    await store.flush();
    expect(saved(env.mem, 'tasks').map((t: { id: string }) => t.id)).toEqual(['a', 'b']);

    // …is merged with it once storage works again.
    env.fail.read.clear();
    await store.flush();
    expect(saved(env.mem, 'tasks').map((t: { id: string }) => t.id).sort()).toEqual(['a', 'b', 'c']);
    expect(store.getState().tasks).toHaveLength(3);
  });

  it('retries a failed save instead of forgetting the change', async () => {
    const { store } = launch(env.driver);
    await store.hydrate();
    env.fail.write.add('doit:tasks');
    store.setState(() => ({ tasks: [task('a') as never] }));
    await store.flush();
    expect(env.mem.has('doit:tasks')).toBe(false);
    env.fail.write.clear();
    await store.flush();
    expect(saved(env.mem, 'tasks')).toHaveLength(1);
  });

  it('keeps a restore point before a backup replaces everything, and can go back to it', async () => {
    env.mem.set('doit:tasks', JSON.stringify([task('mine')]));
    const { store, snaps } = launch(env.driver);
    await store.hydrate();
    await store.restoreAll(JSON.stringify({ app: 'do-it', schemaVersion: 4, data: { tasks: [task('other')] } }));
    expect(store.getState().tasks.map((t) => t.id)).toEqual(['other']);

    const before = (await snaps.listSnapshots()).find((s) => s.reason === 'before-restore');
    expect(before).toBeTruthy();
    await store.restoreAll((await snaps.readSnapshot(before!.key))!);
    expect(store.getState().tasks.map((t) => t.id)).toEqual(['mine']);
    expect(saved(env.mem, 'tasks').map((t: { id: string }) => t.id)).toEqual(['mine']);
  });

  it('takes a daily restore point, but not of an empty app', async () => {
    const empty = launch(env.driver);
    await empty.store.hydrate();
    expect(await empty.snaps.listSnapshots()).toEqual([]);

    env.mem.set('doit:tasks', JSON.stringify([task('a')]));
    const { store, snaps } = launch(env.driver);
    await store.hydrate();
    const list = await snaps.listSnapshots();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ reason: 'daily', tasks: 1, weekly: true });
    // Not again the same day.
    await store.takeDailySnapshot();
    expect(await snaps.listSnapshots()).toHaveLength(1);
  });

  it('keeps a copy of the data before an update changes its format', async () => {
    env.mem.set('doit:schemaVersion', '2');
    env.mem.set('doit:habits', JSON.stringify([{ id: 'h1', name: 'Read', history: [] }]));
    const { store, snaps } = launch(env.driver);
    await store.hydrate();
    const list = await snaps.listSnapshots();
    const pre = list.find((s) => s.reason === 'before-update');
    expect(pre).toMatchObject({ habits: 1 });
    expect(JSON.parse((await snaps.readSnapshot(pre!.key))!).schemaVersion).toBe(2);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('never marks newer data as older (e.g. after an update is rolled back)', async () => {
    env.mem.set('doit:schemaVersion', '12');
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('keeps only a few restore points, dropping old ones to make room', async () => {
    const { snaps } = launch(env.driver);
    const day = 86_400_000;
    for (let i = 0; i < 6; i++) await snaps.saveSnapshot(`{"n":${i}}`, { reason: 'daily', tasks: i, habits: 0 }, 1_000 + i * day);
    const list = await snaps.listSnapshots();
    // The 3 most recent, plus one weekly copy.
    expect(list.map((s) => s.tasks)).toEqual([5, 4, 3, 0]);
    expect([...env.mem.keys()].filter((k) => k.startsWith('doit:snapshot:'))).toHaveLength(4);
  });

  it('a restore point never shows a "couldn’t save" warning or touches live data when space runs out', async () => {
    env.mem.set('doit:tasks', JSON.stringify([task('a')]));
    const { store, snaps, storage } = launch(env.driver);
    const warnings: string[] = [];
    storage.onWriteError((k) => warnings.push(k));
    env.fail.writeAll = true;
    expect(await snaps.saveSnapshot('{}', { reason: 'daily', tasks: 1, habits: 0 })).toBe(false);
    expect(warnings).toEqual([]);
    expect(saved(env.mem, 'tasks')).toHaveLength(1);
    void store;
  });

  it('makes room for live data by dropping old restore points when space runs out', async () => {
    env.mem.set('doit:tasks', JSON.stringify([task('a')]));
    const { store, snaps, storage } = launch(env.driver);
    await store.hydrate();
    expect(await snaps.listSnapshots()).toHaveLength(1);
    // The device is full until a restore point is removed.
    const setItem = env.driver.setItem;
    env.driver.setItem = async (k, v) => {
      if (k === 'doit:tasks' && [...env.mem.keys()].some((x) => x.startsWith('doit:snapshot:'))) throw new Error('quota');
      return setItem(k, v);
    };
    const warnings: string[] = [];
    storage.onWriteError((k) => warnings.push(k));
    store.setState((s) => ({ tasks: [...s.tasks, task('b') as never] }));
    await store.flush();
    expect(saved(env.mem, 'tasks')).toHaveLength(2);
    expect(await snaps.listSnapshots()).toHaveLength(0);
    expect(warnings).toEqual([]);
  });

  it('takes in changes another tab saved, keeping unsaved edits here', async () => {
    const { store } = launch(env.driver);
    await store.hydrate();
    store.setState(() => ({ tasks: [task('here', { updatedAt: 5 }) as never, task('both', { title: 'old', updatedAt: 1 }) as never] }));
    store.receiveExternalChange('doit:tasks', JSON.stringify([task('there'), task('both', { title: 'new', updatedAt: 9 })]));
    const tasks = store.getState().tasks;
    expect(tasks.map((t) => t.id).sort()).toEqual(['both', 'here', 'there']);
    expect(tasks.find((t) => t.id === 'both')?.title).toBe('new');
    await store.flush();
    expect(saved(env.mem, 'tasks')).toHaveLength(3);
  });

  it('erase everything removes all data and restore points', async () => {
    env.mem.set('doit:tasks', JSON.stringify([task('a')]));
    env.mem.set('other-app:key', 'keep');
    const { store } = launch(env.driver);
    await store.hydrate();
    await store.resetAll();
    expect([...env.mem.keys()]).toEqual(['other-app:key']);
    expect(store.getState().tasks).toEqual([]);
  });
});

describe('safety of backup files', () => {
  it('drops a profile picture that points at a web address', async () => {
    const env = makeDriver();
    const { store } = launch(env.driver);
    await store.restoreAll(JSON.stringify({ app: 'do-it', data: { settings: { avatar: 'https://tracker.example/p.png', name: 'Sam' } } }));
    expect(store.getState().settings).toMatchObject({ avatar: '', name: 'Sam' });
    await store.restoreAll(JSON.stringify({ app: 'do-it', data: { settings: { avatar: '🦊' } } }));
    expect(store.getState().settings.avatar).toBe('🦊');
  });

  it('refuses absurdly large files', async () => {
    const { store } = launch(makeDriver().driver);
    await expect(store.restoreAll('x'.repeat(25_000_001))).rejects.toBeInstanceOf(store.NotABackupError);
  });
});

/**
 * Storage, a backup file and another tab can hand over anything. One wrong value used to leave
 * the whole app blank, and it stayed blank each time it was opened.
 */
describe('damaged or hostile data', () => {
  const at = Date.UTC(2026, 11, 1, 12);
  const meta = { createdAt: at, updatedAt: at };
  /** One of everything with every field filled in, the way the app saves it. */
  const good = {
    tasks: [{ ...meta, id: 't1', title: 'Gym', notes: 'Bring water', date: '2026-12-01', time: '07:00', duration: 45, reminder: 10, repeat: 'days', repeatDays: [1, 3], completedDates: ['2026-12-02'], skippedDates: ['2026-12-07'], missedDates: ['2026-12-09'], snoozedUntil: at, startedAt: at, alertClosedAt: at, color: '#2F4F40', icon: '3d:🔥', pushedBack: 2 }],
    habits: [{ ...meta, id: 'h1', name: 'Water', icon: '💧', color: '#4a6b8a', frequency: 'weekly', timesPerWeek: 3, history: ['2026-12-01'], archived: false, goalId: 'g1', perDay: 8, counts: { '2026-12-02': 5 }, order: 1 }],
    countdowns: [{ ...meta, id: 'c1', title: 'Trip', subtitle: 'Rome', date: '2027-01-01', time: '09:30', endDate: '2027-01-05', repeat: 'yearly', alert: 7, category: 'Travel', icon: 'airplane', color: '#A8554B', notes: 'Passport' }],
    goals: [{ ...meta, id: 'g1', title: 'Save', why: 'A home', icon: '🏡', color: '#2F4F40', kind: 'number', targetDate: '2027-06-30', steps: [{ id: 's1', title: 'Open an account', doneAt: at }], target: 5000.5, current: 1200, unit: '£', completedAt: null, order: 2, folderId: 'f1' }],
    goalFolders: [{ id: 'gf_main', name: 'Goals', order: 0, createdAt: 0, updatedAt: 0 }, { ...meta, id: 'f1', name: 'Money', order: 1 }],
    lists: [{ ...meta, id: 'l1', name: 'Shop', icon: '🛒', type: 'groceries' }],
    reminders: [{ ...meta, id: 'r1', listId: 'l1', title: 'Milk', notes: 'Oat', done: true, doneAt: at, remindAt: at, snoozedUntil: at, startedAt: at, flagged: true, aisle: 'dairy' }],
    notes: [{ ...meta, id: 'n1', title: 'Ideas', lines: [{ id: 'x', kind: 'check', text: 'One', done: true }, { id: 'y', kind: 'text', text: 'Two' }], color: '#4A6B8A', pinned: true, editedAt: at }],
    sessions: [{ ...meta, id: 'f1', mode: 'focus', label: 'Study', plannedMin: 25, minutes: 24, completed: true, day: '2026-12-01', taskId: 't1', habitId: null }],
    stats: { activeDays: ['2026-12-01'], plannedDays: ['2026-12-01'], bestStreak: 12, earlyDays: ['2026-12-01'], plannedAheadDays: ['2026-12-01'], promiseDay: '2026-12-01', summitShownAt: at, celebratedDay: '2026-12-01' },
    timer: { status: 'running', mode: 'focus', durationSec: 1500, endsAt: at, remainingSec: 1500, startedAt: at, label: 'Study', taskId: 't1', habitId: null, rounds: 4, round: 2, roundMinutes: 25, countUp: false },
  };

  const str = (v: unknown) => typeof v === 'string';
  const flag = (v: unknown) => typeof v === 'boolean';
  const num = (min: number, max: number) => (v: unknown) => typeof v === 'number' && v >= min && v <= max;
  const moment = (v: unknown) => num(0, 8.64e15)(v) && !Number.isNaN(new Date(v as number).getTime());
  const hex = (v: unknown) => str(v) && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v as string);
  const list = (ok: (v: unknown) => boolean) => (v: unknown) => Array.isArray(v) && v.every(ok);
  const or = (...empty: unknown[]) => (ok: (v: unknown) => boolean) => (v: unknown) => empty.includes(v) || ok(v);
  const maybe = or(undefined, null);
  /** What every screen counts on. */
  const USABLE: Record<string, Record<string, (v: unknown) => boolean>> = {
    tasks: { title: str, notes: maybe(str), date: isDayKey, time: maybe(isTimeKey), duration: maybe(num(1e-9, 1440)), reminder: maybe(num(0, 1e6)), repeat: str, repeatDays: maybe(list(num(0, 6))), completedDates: list(isDayKey), skippedDates: maybe(list(isDayKey)), missedDates: maybe(list(isDayKey)), snoozedUntil: maybe(moment), startedAt: maybe(moment), alertClosedAt: maybe(moment), color: maybe(hex), icon: maybe(str), pushedBack: num(0, 1e9) },
    habits: { name: str, icon: str, color: hex, frequency: str, timesPerWeek: num(1, 7), history: list(isDayKey), archived: flag, goalId: maybe(str), perDay: num(1, 1000), counts: (v) => list(isDayKey)(Object.keys(v as object)) && list(num(0, 1e9))(Object.values(v as object)), order: maybe(num(-1e9, 1e9)) },
    countdowns: { title: str, subtitle: maybe(str), date: isDayKey, time: maybe(isTimeKey), endDate: maybe(isDayKey), repeat: str, alert: maybe(num(0, 366)), category: str, icon: str, color: hex, notes: str },
    goals: { title: str, why: str, icon: str, color: hex, kind: str, targetDate: maybe(isDayKey), steps: list((x) => str((x as { id: unknown }).id) && str((x as { title: unknown }).title)), target: num(0, 1e12), current: num(0, 1e12), unit: str, completedAt: maybe(moment), order: maybe(num(-1e9, 1e9)), folderId: str },
    goalFolders: { name: str, order: maybe(num(-1e9, 1e9)) },
    lists: { name: str, icon: str, type: maybe(str) },
    reminders: { listId: str, title: str, notes: str, done: flag, doneAt: maybe(moment), remindAt: maybe(moment), snoozedUntil: maybe(moment), startedAt: maybe(moment), flagged: flag, aisle: maybe(str) },
    notes: { title: str, lines: list((x) => str((x as { id: unknown }).id) && str((x as { text: unknown }).text)), color: maybe(hex), pinned: flag, editedAt: moment },
    sessions: { mode: str, label: str, plannedMin: num(0, 1e5), minutes: num(0, 1e5), completed: flag, day: isDayKey, taskId: maybe(str), habitId: maybe(str) },
    stats: { activeDays: list(isDayKey), plannedDays: list(isDayKey), bestStreak: num(0, 1e9), earlyDays: maybe(list(isDayKey)), plannedAheadDays: maybe(list(isDayKey)), promiseDay: maybe(isDayKey), summitShownAt: maybe(moment), celebratedDay: maybe(isDayKey) },
    timer: { status: str, mode: str, durationSec: num(0, 1e6), endsAt: maybe(moment), remainingSec: num(0, 1e6), startedAt: maybe(moment), label: str, taskId: maybe(str), habitId: maybe(str), rounds: num(1, 100), round: num(1, 100), roundMinutes: maybe(num(1, 600)), countUp: flag },
  };
  const unusable = (slice: string, r: object) => Object.entries(USABLE[slice]).flatMap(([field, ok]) => (ok((r as Record<string, unknown>)[field]) ? [] : [`${slice}.${field} = ${JSON.stringify((r as Record<string, unknown>)[field])}`]));
  /** A backup file. "∞" stands for 1e999, which a file can hold and JSON.stringify can't write. */
  const file = (data: object) => JSON.stringify({ app: 'do-it', schemaVersion: 14, data }).replace(/"∞"/g, '1e999');
  const NASTY = [null, true, -1, 0.5, 1e300, '∞', '', 'zzz', '__proto__', 'constructor', '2026-13-45', '99:99', [], [null, {}, 'zzz', -1, ['x']], {}, { a: { b: 1 }, '2026-12-01': 'x' }];

  it('good data comes back exactly as it was saved', async () => {
    const { store } = launch(makeDriver().driver);
    await store.restoreAll(file(good));
    const state = store.getState();
    for (const slice of Object.keys(good) as (keyof typeof good)[]) expect([slice, state[slice]]).toEqual([slice, good[slice]]);
  });

  it('whatever a field holds, the record stays and every screen can show it', async () => {
    const { store } = launch(makeDriver().driver);
    const slices = Object.keys(USABLE).filter((k) => Array.isArray(good[k as keyof typeof good]));
    const data = Object.fromEntries(
      slices.map((slice) => {
        const [one] = good[slice as 'tasks'].slice(-1);
        const wrong = NASTY.flatMap((v, i) => [
          // One field at a time, then all of them at once.
          ...Object.keys(USABLE[slice]).map((field) => ({ ...one, id: `${field}-${i}`, [field]: v })),
          { ...Object.fromEntries(Object.keys(one).map((field) => [field, v])), id: `all-${i}` },
        ]);
        return [slice, [...wrong, 'not a record', null, 7, [], {}, { id: 5 }]];
      }),
    );
    await store.restoreAll(file(data));
    for (const slice of slices) {
      const kept = (store.getState()[slice as 'tasks'] as { id: string }[]).filter((r) => r.id !== 'gf_main');
      expect([slice, kept.length]).toEqual([slice, NASTY.length * (Object.keys(USABLE[slice]).length + 1)]);
      expect(kept.flatMap((r) => unusable(slice, r))).toEqual([]);
    }
  });

  it('nor can damaged settings, progress or a damaged timer', async () => {
    const { store } = launch(makeDriver().driver);
    const usual = structuredClone(store.getState().settings);
    /** Without the fields this build doesn't know: those are kept as they are. */
    const pick = (o: object, known: object) => Object.fromEntries(Object.entries(o).filter(([k]) => k in known));
    for (const v of NASTY) {
      const all = (keys: object) => Object.fromEntries(Object.keys(keys).map((k) => [k, v]));
      await store.restoreAll(file({ settings: all(usual), stats: all(good.stats), timer: all(good.timer) }));
      const { settings, stats, timer } = store.getState();
      expect([v, ...unusable('stats', stats), ...unusable('timer', timer)]).toEqual([v]);
      // Every setting is still the kind of thing it always is.
      const kinds = (s: object) => Object.fromEntries(Object.entries(s).filter(([k]) => k !== 'persona').map(([k, x]) => [k, typeof x]));
      expect([v, kinds(settings)]).toEqual([v, kinds(usual)]);
      expect([v, isTimeKey(settings.dailyPromptTime), isTimeKey(settings.planTomorrowTime), isTimeKey(settings.eveningCheckTime)]).toEqual([v, true, true, true]);
      expect([v, kinds({ ...usual.display, ...pick(settings.display, usual.display) })]).toEqual([v, kinds(usual.display)]);
    }
    for (const slice of ['settings', 'stats', 'timer', 'tasks', 'goalFolders'] as const) {
      await store.restoreAll(file({ [slice]: 'zzz' }));
      expect([slice, typeof store.getState()[slice]]).toEqual([slice, 'object']);
    }
  });

  it('a plan whose day is damaged goes on the day it was made, and keeps its ticks', async () => {
    const { store } = launch(makeDriver().driver);
    const plan = (id: string, extra: object) => ({ ...task(id), ...meta, ...extra });
    await store.restoreAll(
      file({
        tasks: [
          plan('gone', { date: 'zzz', completedDates: ['zzz'] }),
          // The web's date box used to take six-digit years, and "Gym at 24" was saved as 24:00.
          plan('year', { date: '202612-12-24', completedDates: ['202612-12-24'] }),
          plan('midnight', { time: '24:00', duration: 59_999_999 }),
        ],
      }),
    );
    expect(store.getState().tasks).toMatchObject([
      { id: 'gone', date: '2026-12-01', completedDates: ['2026-12-01'] },
      { id: 'year', date: '2026-12-24', completedDates: ['2026-12-24'] },
      { id: 'midnight', time: '23:59', duration: 1440 },
    ]);
  });

  it('can’t change anything outside its own record', async () => {
    const { store } = launch(makeDriver().driver);
    const evil = '"__proto__":{"polluted":"yes","done":true,"color":"#fff"},"constructor":{"prototype":{"polluted":"yes"}}';
    const record = (id: string) => `{"id":"${id}",${evil}}`;
    const slices = ['tasks', 'habits', 'countdowns', 'goals', 'goalFolders', 'lists', 'reminders', 'notes', 'sessions'] as const;
    await store.restoreAll(`{"app":"do-it","schemaVersion":14,${evil},"data":{${evil},"settings":{${evil}},"stats":{${evil}},"timer":{${evil}},${slices.map((k) => `"${k}":[${record(k)}]`).join()}}}`);
    expect([({} as { polluted?: string }).polluted, ([] as { polluted?: string }).polluted]).toEqual([undefined, undefined]);
    const state = store.getState();
    for (const r of [state.settings, state.stats, state.timer, ...slices.map((k) => (state[k] as { id: string }[]).find((x) => x.id === k)!)]) {
      expect(Object.getPrototypeOf(r)).toBe(Object.prototype);
      expect((r as { polluted?: string }).polluted).toBeUndefined();
    }
  });

  it('a file edited by hand can’t switch Premium on, and nothing else in it is lost', async () => {
    const { store } = launch(makeDriver().driver);
    await store.restoreAll(file({ settings: { name: 'Sam', plan: 'premium', nightColor: 'ruby', tone: 'savage' } }));
    expect(store.getState().settings).toMatchObject({ name: 'Sam', plan: 'free', nightColor: 'ruby', tone: 'savage' });
  });

  it('a timer that says it’s running but not until when is stopped', async () => {
    const { store } = launch(makeDriver().driver);
    await store.restoreAll(file({ timer: { ...good.timer, endsAt: 'x' } }));
    expect(store.getState().timer).toMatchObject({ status: 'idle', endsAt: null, label: 'Study' });
  });
});

describe('v6: order for habits and goals', () => {
  it('upgrading gives every habit and goal an order and keeps all their progress', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '5');
    env.mem.set('doit:habits', JSON.stringify([{ id: 'h1', name: 'Read', history: ['2026-12-01'], createdAt: 1, updatedAt: 1 }, { id: 'h2', name: 'Gym', history: [], createdAt: 2, updatedAt: 2 }]));
    env.mem.set('doit:goals', JSON.stringify([{ id: 'g1', title: 'Get fit', steps: [{ id: 's', title: 'x', doneAt: 5 }] }]));
    const { store } = launch(env.driver);
    await store.hydrate();
    const s = store.getState();
    expect(s.habits.map((h) => [h.id, h.order, h.history])).toEqual([['h1', 0, ['2026-12-01']], ['h2', 1, []]]);
    expect(s.goals[0]).toMatchObject({ id: 'g1', order: 0, steps: [{ id: 's', doneAt: 5 }] });
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });
});

describe('v7: countdown subtitle, time, end date, repeat and alert', () => {
  it('upgrading keeps every countdown as it was, with no repeat and no alert, and saves that', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '6');
    const cd = { id: 'c1', title: 'Exam', date: '2026-03-30', category: 'Exams', icon: '🎓', color: '#2F4F40', createdAt: 1, updatedAt: 1 };
    env.mem.set('doit:countdowns', JSON.stringify([cd]));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().countdowns).toEqual([{ ...cd, repeat: 'none', alert: null }]);
    await store.flush();
    expect(saved(env.mem, 'countdowns')).toEqual([{ ...cd, repeat: 'none', alert: null }]);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('drops broken new fields but keeps the countdown', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '7');
    env.mem.set(
      'doit:countdowns',
      JSON.stringify([{ id: 'c1', title: 'Trip', date: '2026-12-20', subtitle: 5, time: 'noon', endDate: '2026-12-10', repeat: 'daily', alert: -3 }]),
    );
    const { store } = launch(env.driver);
    await store.hydrate();
    const c = store.getState().countdowns[0];
    expect(c).toMatchObject({ id: 'c1', title: 'Trip', date: '2026-12-20', repeat: 'none', alert: null });
    expect(c.subtitle).toBeUndefined();
    expect(c.time).toBeUndefined();
    expect(c.endDate).toBeUndefined();
  });
});

describe('v9: tasks that repeat on chosen days', () => {
  it('upgrading keeps every task and its ticks exactly as they were', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '8');
    const old = [task('a', { repeat: 'weekly', completedDates: ['2026-12-01'] }), task('b', { repeat: 'weekdays' }), task('c')];
    env.mem.set('doit:tasks', JSON.stringify(old));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().tasks).toEqual(old);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('keeps chosen days, and a task whose days are damaged still repeats weekly', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '9');
    env.mem.set('doit:tasks', JSON.stringify([
      task('a', { repeat: 'days', repeatDays: [3, 1, 1, 9], completedDates: ['2026-12-02'] }),
      task('b', { repeat: 'days', repeatDays: 'oops' }),
    ]));
    const { store } = launch(env.driver);
    await store.hydrate();
    const [a, b] = store.getState().tasks;
    expect(a).toMatchObject({ repeat: 'days', repeatDays: [1, 3], completedDates: ['2026-12-02'] });
    expect(b.repeat).toBe('weekly');
  });
});

describe('v8: goal folders', () => {
  it('upgrading puts every goal in the main Goals folder, keeps all progress, and saves it', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '7');
    const g1 = { id: 'g1', title: 'Get fit', icon: '🏃', color: '#000', kind: 'steps', steps: [{ id: 's', title: 'x', doneAt: 5 }], order: 0, createdAt: 1, updatedAt: 1 };
    const g2 = { id: 'g2', title: 'Read', icon: '📚', color: '#000', kind: 'number', steps: [], target: 12, current: 4, order: 1, completedAt: null, createdAt: 2, updatedAt: 2 };
    env.mem.set('doit:goals', JSON.stringify([g1, g2]));
    const { store } = launch(env.driver);
    await store.hydrate();
    const s = store.getState();
    expect(s.goals).toEqual([
      { ...g1, folderId: 'gf_main' },
      { ...g2, folderId: 'gf_main' },
    ]);
    expect(s.goalFolders.map((f) => [f.id, f.name])).toEqual([['gf_main', 'Goals']]);
    await store.flush();
    expect(saved(env.mem, 'goals')).toEqual([
      { ...g1, folderId: 'gf_main' },
      { ...g2, folderId: 'gf_main' },
    ]);
    expect(saved(env.mem, 'goalFolders').map((f: { id: string }) => f.id)).toEqual(['gf_main']);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('an old backup (no folders) restores with every goal in the main folder', async () => {
    const env = makeDriver();
    const { store } = launch(env.driver);
    await store.hydrate();
    await store.restoreAll(JSON.stringify({ app: 'do-it', schemaVersion: 7, data: { goals: [{ id: 'g1', title: 'Run', steps: [] }] } }));
    expect(store.getState().goals[0].folderId).toBe('gf_main');
    expect(store.getState().goalFolders.some((f) => f.id === 'gf_main' && !f.deletedAt)).toBe(true);
  });

  it('brings the main folder back if it is missing or was deleted', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '8');
    env.mem.set('doit:goalFolders', JSON.stringify([{ id: 'gf_main', name: 'Mine', deletedAt: Date.now() - 1000 }, { id: 'gf_2027', name: '2027' }]));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().goalFolders.map((f) => [f.id, f.name, f.deletedAt ?? null])).toEqual([
      ['gf_main', 'Mine', null],
      ['gf_2027', '2027', null],
    ]);
  });

  it('deleting a folder never deletes its goals: they move to the main folder, and undo puts them back', async () => {
    const env = makeDriver();
    const { store } = launch(env.driver);
    await store.hydrate();
    /* eslint-disable @typescript-eslint/no-require-imports -- same module copy as the store above */
    let folders!: typeof import('../actions/goalFolders');
    let goals!: typeof import('../actions/goals');
    jest.isolateModules(() => {
      jest.doMock('../store', () => store);
      folders = require('../actions/goalFolders');
      goals = require('../actions/goals');
    });
    jest.dontMock('../store'); // later launches must load a fresh store again
    /* eslint-enable @typescript-eslint/no-require-imports */
    const gym = folders.addGoalFolder('Gym');
    const g = goals.addGoal({ title: 'Bench 100kg', icon: '🏋️', color: '#000', kind: 'steps', steps: [], folderId: gym.id });
    const moved = folders.deleteGoalFolder(gym.id);
    expect(moved).toEqual([g.id]);
    const after = store.getState();
    expect(after.goals.find((x) => x.id === g.id)).toMatchObject({ folderId: 'gf_main' });
    expect(after.goals.find((x) => x.id === g.id)?.deletedAt).toBeFalsy();
    expect(folders.deleteGoalFolder('gf_main')).toEqual([]);
    folders.restoreGoalFolder(gym.id, moved);
    expect(store.getState().goals.find((x) => x.id === g.id)?.folderId).toBe(gym.id);
    expect(store.getState().goalFolders.find((f) => f.id === gym.id)?.deletedAt).toBeNull();
  });

  it('a goal pointing at a folder that is gone is shown in the main folder', () => {
    /* eslint-disable-next-line @typescript-eslint/no-require-imports */
    const { folderIdOf } = require('../actions/goalFolders') as typeof import('../actions/goalFolders');
    const fs = [{ id: 'gf_main', name: 'Goals', createdAt: 0, updatedAt: 0 }, { id: 'x', name: 'Old', deletedAt: 1, createdAt: 0, updatedAt: 0 }];
    expect(folderIdOf({ folderId: 'x' }, fs)).toBe('gf_main');
    expect(folderIdOf({ folderId: 'nope' }, fs)).toBe('gf_main');
    expect(folderIdOf({}, fs)).toBe('gf_main');
  });
});

describe('v10: Modern is the standard font', () => {
  const OLD = { logoFont: 'newsreader', displayFont: 'instrument', textFont: 'system' };
  const settingsWith = (fonts: object) => ({ name: 'Sam', theme: 'dark', ...fonts });

  it('a new install starts on Modern', async () => {
    const env = makeDriver();
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().settings).toMatchObject({ logoFont: 'inter', displayFont: 'inter', textFont: 'inter' });
  });

  it('upgrading moves the old standard fonts to Modern, keeps every other setting, and saves it', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '9');
    env.mem.set('doit:settings', JSON.stringify(settingsWith(OLD)));
    env.mem.set('doit:tasks', JSON.stringify([task('a')]));
    const { store } = launch(env.driver);
    await store.hydrate();
    const want = { name: 'Sam', theme: 'dark', logoFont: 'inter', displayFont: 'inter', textFont: 'inter' };
    expect(store.getState().settings).toMatchObject(want);
    expect(store.getState().tasks).toEqual([task('a')]);
    await store.flush();
    expect(saved(env.mem, 'settings')).toMatchObject(want);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('upgrading keeps fonts someone picked themselves', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '9');
    const mine = { logoFont: 'fraunces', displayFont: 'fraunces', textFont: 'nunito' };
    env.mem.set('doit:settings', JSON.stringify(settingsWith(mine)));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().settings).toMatchObject(mine);
  });

  it('after the upgrade, choosing the Classic style sticks across launches', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '10');
    env.mem.set('doit:settings', JSON.stringify(settingsWith(OLD)));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().settings).toMatchObject(OLD);
  });
});

describe('v11: missed plans', () => {
  it('upgrading keeps every task and its ticks exactly as they were', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '10');
    const old = [task('a', { repeat: 'daily', completedDates: ['2026-12-01'] }), task('b')];
    env.mem.set('doit:tasks', JSON.stringify(old));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().tasks).toEqual(old);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('keeps the days marked missed, and drops damaged entries', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '12');
    env.mem.set('doit:tasks', JSON.stringify([task('a', { repeat: 'daily', missedDates: ['2026-12-02', 7, null] })]));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().tasks[0].missedDates).toEqual(['2026-12-02']);
  });

  it('moves anyone on the removed Jet night background to Black, keeping the rest', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '11');
    env.mem.set('doit:settings', JSON.stringify({ onboarded: true, name: 'Sam', nightBackground: 'jet', nightColor: 'violet' }));
    const { store } = launch(env.driver);
    await store.hydrate();
    const st = store.getState().settings;
    expect(st.nightBackground).toBe('black');
    expect(st.name).toBe('Sam');
    expect(st.nightColor).toBe('violet');
  });
});

describe('v13: an icon on a plan', () => {
  it('upgrading keeps every plan exactly as it was, without an icon', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '12');
    const old = [task('a', { repeat: 'daily', completedDates: ['2026-12-01'], color: '#2F4F40' }), task('b')];
    env.mem.set('doit:tasks', JSON.stringify(old));
    const { store } = launch(env.driver);
    await store.hydrate();
    expect(store.getState().tasks).toEqual(old);
    expect(saved(env.mem, 'schemaVersion')).toBe(14);
  });

  it('keeps the icon through a restart and a backup, and drops a damaged one but not its plan', async () => {
    const env = makeDriver();
    env.mem.set('doit:schemaVersion', '13');
    env.mem.set('doit:tasks', JSON.stringify([task('a', { icon: '🏋️' }), task('b', { icon: 7 }), task('c', { icon: 'call-outline' }), task('d', { icon: null }), task('e')]));
    const icons = (s: Store) => s.getState().tasks.map((x) => [x.id, x.icon]);
    const want = [['a', '🏋️'], ['b', null], ['c', 'call-outline'], ['d', null], ['e', undefined]];

    const { store } = launch(env.driver);
    await store.hydrate();
    expect(icons(store)).toEqual(want);

    const file = store.exportAll();
    const other = launch(makeDriver().driver).store;
    await other.hydrate();
    await other.restoreAll(file);
    expect(icons(other)).toEqual(want);
  });
});
