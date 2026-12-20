import { beforeEach, describe, expect, it, jest } from '@jest/globals';

import type { StorageDriver } from '@/lib/storage';

type Cloud = typeof import('../cloudBackup');
type Store = typeof import('@/store/store');

/** iCloud Drive, in memory: path → [text, modified time]. */
const mockFiles = new Map<string, { text: string; at: number }>();
const mockICloud = { available: true, clock: 1_000 };

jest.mock('../../../modules/cloud-backup/src/CloudBackupModule', () => ({
  cloudNative: {
    isAvailable: async () => mockICloud.available,
    write: async (name: string, text: string) => void mockFiles.set(name, { text, at: ++mockICloud.clock }),
    read: async (name: string) => mockFiles.get(name)?.text ?? null,
    remove: async (name: string) => void mockFiles.delete(name),
    list: async () => [...mockFiles].map(([name, f]) => ({ name, modifiedAt: f.at, size: f.text.length })).sort((a, b) => b.modifiedAt - a.modifiedAt),
  },
}));

function memoryDriver(): StorageDriver {
  const mem = new Map<string, string>();
  return {
    getItem: async (k) => mem.get(k) ?? null,
    setItem: async (k, v) => void mem.set(k, v),
    removeItem: async (k) => void mem.delete(k),
    getAllKeys: async () => [...mem.keys()],
  };
}

/** A fresh install of the app (new phone, or deleted and reinstalled): empty storage. */
function install(): { cloud: Cloud; store: Store } {
  let cloud!: Cloud;
  let store!: Store;
  /* eslint-disable @typescript-eslint/no-require-imports -- a fresh module copy per install */
  jest.isolateModules(() => {
    require('@/lib/storage').setStorageDriver(memoryDriver());
    store = require('@/store/store');
    cloud = require('../cloudBackup');
  });
  /* eslint-enable @typescript-eslint/no-require-imports */
  return { cloud, store };
}

const task = (id: string) => ({ id, title: id, date: '2026-12-01', completedDates: [], repeat: 'none', reminder: null, createdAt: 1, updatedAt: 1 });
const latestTasks = () => JSON.parse(mockFiles.get('Do It backup.json')!.text).data.tasks.map((t: { id: string }) => t.id);

describe('iCloud backup', () => {
  beforeEach(() => {
    mockFiles.clear();
    mockICloud.available = true;
  });

  it('never saves an empty app, so a fresh install cannot replace a good backup', async () => {
    const { cloud, store } = install();
    await store.hydrate();
    expect(await cloud.backUpToCloud()).toBe('skipped');
    expect(mockFiles.size).toBe(0);
  });

  it('saves everything, skips when nothing changed, and keeps a daily copy', async () => {
    const { cloud, store } = install();
    await store.hydrate();
    store.setState((s) => ({ tasks: [...s.tasks, task('a') as never] }));
    expect(await cloud.backUpToCloud()).toBe('saved');
    expect(latestTasks()).toEqual(['a']);
    expect([...mockFiles.keys()].some((k) => /^Earlier copies\/Do It backup \d{4}-\d{2}-\d{2}\.json$/.test(k))).toBe(true);
    expect(await cloud.backUpToCloud()).toBe('unchanged');
    expect((await cloud.cloudState()).kind).toBe('on');
  });

  it('comes back on a new phone or after reinstalling', async () => {
    const first = install();
    await first.store.hydrate();
    first.store.setState((s) => ({ tasks: [...s.tasks, task('a') as never, task('b') as never] }));
    await first.cloud.backUpToCloud();

    const again = install();
    await again.store.hydrate();
    expect(again.store.getState().tasks).toEqual([]);
    const found = await again.cloud.findCloudBackups();
    expect(found[0].name).toBe('Do It backup.json');
    const r = await again.store.restoreAll((await again.cloud.readCloudBackup(found[0].name))!);
    expect(r.tasks).toBe(2);
  });

  it('keeps what was in iCloud before a new install first saves over it', async () => {
    const first = install();
    await first.store.hydrate();
    first.store.setState((s) => ({ tasks: [...s.tasks, task('old') as never] }));
    await first.cloud.backUpToCloud();

    // Reinstalled and chose to start fresh: the new data is saved, the old is kept aside.
    const again = install();
    await again.store.hydrate();
    again.store.setState((s) => ({ tasks: [...s.tasks, task('new') as never] }));
    await again.cloud.backUpToCloud();
    expect(latestTasks()).toEqual(['new']);
    const kept = [...mockFiles.keys()].find((k) => k.startsWith('Earlier copies/Do It backup from before'));
    expect(kept && JSON.parse(mockFiles.get(kept)!.text).data.tasks.map((t: { id: string }) => t.id)).toEqual(['old']);
  });

  it('does nothing when iCloud Drive is off, or when the person turned it off', async () => {
    const { cloud, store } = install();
    await store.hydrate();
    store.setState((s) => ({ tasks: [...s.tasks, task('a') as never] }));
    mockICloud.available = false;
    expect(await cloud.backUpToCloud()).toBe('unavailable');
    expect((await cloud.cloudState()).kind).toBe('unavailable');
    mockICloud.available = true;
    await cloud.setCloudBackupOn(false);
    expect(await cloud.backUpToCloud({ force: true })).toBe('skipped');
    expect(mockFiles.size).toBe(0);
  });
});
