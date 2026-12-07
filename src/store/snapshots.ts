import { storage } from '@/lib/storage';

/**
 * Automatic restore points, kept on the device next to the live data.
 *
 * A copy of everything (the same format as a backup file) is saved once a day,
 * before an app update changes how data is stored, and before a backup file
 * replaces what's there. If anything ever goes wrong, Profile → "Restore an
 * earlier copy" brings it back. Only "Erase everything" removes them.
 */

export type SnapshotReason = 'daily' | 'before-restore' | 'before-update';

export interface Snapshot {
  key: string;
  at: number;
  reason: SnapshotReason;
  /** Counts shown in the picker so people can tell copies apart. */
  tasks: number;
  habits: number;
  /** Kept for a week so a problem noticed late can still be undone. */
  weekly?: boolean;
}

const INDEX = 'snapshots';
const HOUR = 3_600_000;
/** Recent copies kept (the weekly one comes on top). */
const KEEP_RECENT = 3;
const DAILY_EVERY_MS = 20 * HOUR;
const WEEKLY_EVERY_MS = 7 * 24 * HOUR;

async function index(): Promise<Snapshot[]> {
  const list = await storage.read<unknown>(INDEX, []);
  return Array.isArray(list) ? list.filter((s): s is Snapshot => !!s && typeof s.key === 'string' && typeof s.at === 'number') : [];
}

/** Restore points, newest first. */
export async function listSnapshots(): Promise<Snapshot[]> {
  return (await index()).sort((a, b) => b.at - a.at);
}

export function readSnapshot(key: string): Promise<string | null> {
  return storage.readRaw(key);
}

/** True when the newest daily copy is old enough to take another. */
export async function dailySnapshotDue(now = Date.now()) {
  const last = Math.max(0, ...(await index()).filter((s) => s.reason === 'daily').map((s) => s.at));
  return now - last >= DAILY_EVERY_MS;
}

/**
 * Save a restore point. Never throws and never shows a "couldn't save" message:
 * if the device is short of space, older copies make room first, and if it still
 * doesn't fit the live data simply carries on without one.
 */
export async function saveSnapshot(json: string, meta: Omit<Snapshot, 'key' | 'at' | 'weekly'>, now = Date.now()): Promise<boolean> {
  try {
    let list = await index();
    const weeklyAt = Math.max(-Infinity, ...list.filter((s) => s.weekly).map((s) => s.at));
    const snap: Snapshot = { ...meta, key: `snapshot:${now}-${Math.random().toString(36).slice(2, 8)}`, at: now, ...(meta.reason === 'daily' && now - weeklyAt >= WEEKLY_EVERY_MS ? { weekly: true } : {}) };

    let saved = await storage.writeRaw(snap.key, json);
    // Out of space: drop the oldest copies (never the live data) and try again.
    while (!saved && list.length) {
      const oldest = [...list].sort((a, b) => a.at - b.at)[0];
      list = list.filter((s) => s !== oldest);
      await storage.remove(oldest.key).catch(() => {});
      saved = await storage.writeRaw(snap.key, json);
    }
    if (!saved) {
      await storage.write(INDEX, list, { quiet: true });
      return false;
    }

    list = [...list, snap];
    // Keep one weekly copy (the newest) and the most recent few of the rest.
    const weekly = list.filter((s) => s.weekly).sort((a, b) => b.at - a.at);
    const recent = list.filter((s) => !s.weekly).sort((a, b) => b.at - a.at);
    const keep = [...weekly.slice(0, 1), ...recent.slice(0, KEEP_RECENT)];
    const drop = list.filter((s) => !keep.includes(s));
    await storage.write(INDEX, keep, { quiet: true });
    await Promise.all(drop.map((s) => storage.remove(s.key).catch(() => {})));
    return true;
  } catch (e) {
    console.warn('[snapshots] could not save a restore point', e);
    return false;
  }
}

/**
 * Live data always comes first: when a save fails for lack of space, the oldest
 * restore point is removed to make room. Returns false when none are left.
 */
export async function dropOldestSnapshot(): Promise<boolean> {
  const list = await index();
  if (!list.length) return false;
  const oldest = [...list].sort((a, b) => a.at - b.at)[0];
  await storage.remove(oldest.key).catch(() => {});
  await storage.write(INDEX, list.filter((s) => s !== oldest), { quiet: true });
  return true;
}

export async function clearSnapshots() {
  const list = await index();
  await Promise.all(list.map((s) => storage.remove(s.key).catch(() => {})));
  await storage.remove(INDEX).catch(() => {});
}
