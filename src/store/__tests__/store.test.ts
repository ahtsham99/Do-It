import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import { setStorageDriver, type StorageDriver } from '@/lib/storage';

import { setListIcon } from '../actions/reminders';
import { addTask, moveToDay, restoreDates, updateTask } from '../actions/tasks';
import { completeTimer, startTimer } from '../actions/timer';
import { exportAll, flush, getState, NotABackupError, restoreAll, setState } from '../store';

const mockPhoneClock = { uses24hourClock: false };
jest.mock('expo-localization', () => ({
  ...jest.requireActual<typeof import('expo-localization')>('expo-localization'),
  getCalendars: () => [mockPhoneClock],
}));

const mem = new Map<string, string>();
const driver: StorageDriver = {
  getItem: async (k) => mem.get(k) ?? null,
  setItem: async (k, v) => void mem.set(k, v),
  removeItem: async (k) => void mem.delete(k),
};
setStorageDriver(driver);

const backup = (data: object) => JSON.stringify({ app: 'do-it', schemaVersion: 4, data });

describe('backup restore', () => {
  beforeEach(() => mem.clear());

  it('rejects files that are not Do It backups', async () => {
    await expect(restoreAll('not json')).rejects.toBeInstanceOf(NotABackupError);
    await expect(restoreAll(JSON.stringify({ app: 'other', data: {} }))).rejects.toBeInstanceOf(NotABackupError);
    await expect(restoreAll(JSON.stringify({ app: 'do-it', data: [] }))).rejects.toBeInstanceOf(NotABackupError);
  });

  it('drops broken records and fills missing fields instead of crashing', async () => {
    const r = await restoreAll(
      backup({
        tasks: [null, 'x', { title: 'no id' }, { id: 't1', title: 'Gym', date: '2026-11-29' }],
        habits: [{ id: 'h1', name: 'Read', history: ['2026-11-28', 5] }],
        goals: [{ id: 'g1', title: 'Run', steps: 'oops' }],
        lists: 'nope',
        settings: [1, 2],
      }),
    );
    expect(r).toEqual({ tasks: 1, habits: 1 });
    const s = getState();
    expect(s.tasks[0]).toMatchObject({ id: 't1', completedDates: [], repeat: 'none', reminder: null });
    expect(s.habits[0]).toMatchObject({ history: ['2026-11-28'], frequency: 'daily', timesPerWeek: 1 });
    expect(s.goals[0].steps).toEqual([]);
    expect(s.lists.length).toBeGreaterThan(0);
    expect(s.settings.onboarded).toBe(false);
  });

  it('starts on the phone’s own clock, and never changes a saved choice', async () => {
    for (const phone of [true, false]) {
      mockPhoneClock.uses24hourClock = phone;
      await restoreAll(backup({}));
      expect(getState().settings.use24h).toBe(phone);
      await restoreAll(backup({ settings: { use24h: !phone } }));
      expect(getState().settings.use24h).toBe(!phone);
    }
  });

  it('clears items deleted more than 30 days ago, keeps recent deletes for undo', async () => {
    const now = Date.now();
    await restoreAll(
      backup({
        countdowns: [
          { id: 'old', title: 'Old', date: '2025-01-01', deletedAt: now - 40 * 86_400_000 },
          { id: 'new', title: 'New', date: '2025-01-01', deletedAt: now - 86_400_000 },
        ],
      }),
    );
    expect(getState().countdowns.map((c) => c.id)).toEqual(['new']);
  });

  it('round-trips an export', async () => {
    await restoreAll(backup({ tasks: [{ id: 't1', title: 'Gym', date: '2026-11-29', completedDates: [], repeat: 'none', reminder: null, createdAt: 1, updatedAt: 2 }] }));
    const again = await restoreAll(exportAll());
    expect(again.tasks).toBe(1);
    expect(getState().tasks[0]).toMatchObject({ id: 't1', createdAt: 1, updatedAt: 2 });
  });

  it('saves straight away on flush', async () => {
    setState((s) => ({ tasks: [...s.tasks, { ...s.tasks[0], id: 't2' }] }));
    await flush();
    expect(JSON.parse(mem.get('doit:tasks') ?? '[]')).toHaveLength(2);
  });
});

describe('focus timer', () => {
  it('records a session on the day it ended, even if noticed the next day', async () => {
    await restoreAll(backup({ habits: [{ id: 'h1', name: 'Read', history: [] }] }));
    startTimer({ minutes: 25, habitId: 'h1' });
    const yesterdayEvening = new Date();
    yesterdayEvening.setDate(yesterdayEvening.getDate() - 1);
    yesterdayEvening.setHours(23, 40, 0, 0);
    setState((s) => ({ timer: { ...s.timer, endsAt: yesterdayEvening.getTime() } }));
    completeTimer();
    const pad = (n: number) => String(n).padStart(2, '0');
    const day = `${yesterdayEvening.getFullYear()}-${pad(yesterdayEvening.getMonth() + 1)}-${pad(yesterdayEvening.getDate())}`;
    const s = getState();
    expect(s.sessions.at(-1)).toMatchObject({ day, completed: true, minutes: 25 });
    expect(s.habits[0].history).toEqual([day]);
  });
});

describe('pushed back (Finally did it milestone)', () => {
  it('counts moves to a later day, and an undo takes one back', () => {
    const task = addTask({ title: 'Call the bank', date: '2026-12-01', repeat: 'none', reminder: null });
    const get = () => getState().tasks.find((t) => t.id === task.id)!;
    moveToDay([task.id], '2026-12-02');
    updateTask(task.id, { date: '2026-12-05' });
    updateTask(task.id, { date: '2026-12-03' }); // earlier: not pushed back
    expect(get().pushedBack).toBe(2);
    const moved = moveToDay([task.id], '2026-12-09');
    expect(get().pushedBack).toBe(3);
    restoreDates(moved);
    expect(get()).toMatchObject({ pushedBack: 2, date: '2026-12-03' });
  });
});

describe('icons', () => {
  it('sets, changes and removes a plan’s icon, and leaves the rest of the plan alone', () => {
    const { id } = addTask({ title: 'Gym', date: '2026-12-01', repeat: 'daily', reminder: null, icon: '🏋️' });
    const get = () => getState().tasks.find((t) => t.id === id)!;
    expect(get().icon).toBe('🏋️');
    updateTask(id, { icon: '🏃' });
    expect(get()).toMatchObject({ icon: '🏃', title: 'Gym', repeat: 'daily' });
    updateTask(id, { icon: null });
    expect(get()).toMatchObject({ icon: null, title: 'Gym', repeat: 'daily' });
    expect(addTask({ title: 'Read', date: '2026-12-01', repeat: 'none', reminder: null }).icon).toBeFalsy();
  });

  it('a new icon keeps a list’s items and the way it works', () => {
    setState(() => ({ lists: [{ id: 'l1', name: 'Weekend', icon: '🛒', createdAt: 1, updatedAt: 1 }] }));
    setListIcon('l1', '🎒', 'groceries');
    expect(getState().lists).toEqual([{ id: 'l1', name: 'Weekend', icon: '🎒', type: 'groceries', createdAt: 1, updatedAt: expect.any(Number) }]);
  });
});
