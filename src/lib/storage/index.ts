import { asyncStorageDriver } from './asyncStorageDriver';
import type { StorageDriver } from './types';

export type { StorageDriver, SyncMeta } from './types';

const NAMESPACE = 'doit';

let driver: StorageDriver = asyncStorageDriver;

/** Swap the backing driver (e.g. for a synced/cloud driver or tests). */
export function setStorageDriver(next: StorageDriver) {
  driver = next;
}

/** The full key a slice is saved under (`doit:<key>`), e.g. to match web `storage` events. */
export const storageKey = (key: string) => `${NAMESPACE}:${key}`;
const k = storageKey;

const writeErrorListeners = new Set<(key: string, error: unknown) => void>();

/** Hear about saves that failed (storage full, private mode…), so the app can say so. */
export function onWriteError(fn: (key: string, error: unknown) => void) {
  writeErrorListeners.add(fn);
  return () => {
    writeErrorListeners.delete(fn);
  };
}

/**
 * What a careful read found:
 * - `ok`: saved data, parsed.
 * - `missing`: nothing saved under this key (a fresh install, or never used).
 * - `corrupt`: something is saved but it isn't valid JSON. A copy is set aside
 *   (`doit:damaged:<key>:<time>`) before anything can overwrite it.
 * - `unavailable`: storage itself failed, even after retrying. The data may
 *   still be there, so the caller must not overwrite it.
 */
export type ReadResult<T> = { status: 'ok'; value: T } | { status: 'missing' } | { status: 'corrupt' } | { status: 'unavailable'; error: unknown };

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tell listeners a save failed (for callers that retried quietly first). */
export function reportWriteError(key: string, error: unknown = new Error('write failed')) {
  writeErrorListeners.forEach((fn) => fn(key, error));
}

export const storage = {
  /** Read and parse a key, falling back on any problem. Fine for small, rebuildable values. */
  async read<T>(key: string, fallback: T): Promise<T> {
    const r = await storage.readSafely<T>(key);
    return r.status === 'ok' ? r.value : fallback;
  },

  /** Read a key and say exactly what happened, so saved progress is never mistaken for "nothing saved". */
  async readSafely<T>(key: string, attempts = 3): Promise<ReadResult<T>> {
    let raw: string | null = null;
    let lastError: unknown;
    for (let i = 0; i < attempts; i++) {
      try {
        raw = await driver.getItem(k(key));
        lastError = undefined;
        break;
      } catch (e) {
        lastError = e;
        if (i < attempts - 1) await pause(100 * (i + 1));
      }
    }
    if (lastError !== undefined) {
      console.warn(`[storage] couldn't read ${key}`, lastError);
      return { status: 'unavailable', error: lastError };
    }
    if (raw == null) return { status: 'missing' };
    try {
      return { status: 'ok', value: JSON.parse(raw) as T };
    } catch (e) {
      console.warn(`[storage] ${key} is damaged; keeping a copy`, e);
      try {
        await driver.setItem(k(`damaged:${key}:${Date.now()}`), raw);
      } catch {
        // Best effort: the original is still in place until the next save.
      }
      return { status: 'corrupt' };
    }
  },

  /** Save a value. Resolves to false (and tells onWriteError listeners) if it couldn't be saved. */
  async write<T>(key: string, value: T, { quiet = false } = {}): Promise<boolean> {
    try {
      await driver.setItem(k(key), JSON.stringify(value));
      return true;
    } catch (e) {
      console.warn(`[storage] failed to write ${key}`, e);
      if (!quiet) writeErrorListeners.forEach((fn) => fn(key, e));
      return false;
    }
  },

  /** Save a string as is (already-serialized data such as a backup). */
  async writeRaw(key: string, value: string): Promise<boolean> {
    try {
      await driver.setItem(k(key), value);
      return true;
    } catch (e) {
      console.warn(`[storage] failed to write ${key}`, e);
      return false;
    }
  },

  async readRaw(key: string): Promise<string | null> {
    try {
      return await driver.getItem(k(key));
    } catch {
      return null;
    }
  },

  async remove(key: string): Promise<void> {
    await driver.removeItem(k(key));
  },

  /** Remove every key this app saved (only for "Erase everything"). */
  async removeAll(): Promise<void> {
    const keys = (await driver.getAllKeys?.()) ?? [];
    await Promise.all(keys.filter((key) => key.startsWith(`${NAMESPACE}:`)).map((key) => driver.removeItem(key)));
  },
};
