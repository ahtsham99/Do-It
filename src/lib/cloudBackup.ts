import { cloudNative, type CloudFile } from '../../modules/cloud-backup/src/CloudBackupModule';

import { todayKey } from '@/lib/dates';
import { storage } from '@/lib/storage';
import { backupForCloud } from '@/store/store';

/**
 * Automatic backup to the person's own iCloud Drive (iPhone only).
 *
 * Do It has no accounts, so iCloud is what carries data to a new phone or back
 * after deleting and reinstalling the app. The files sit in iCloud Drive › Do It
 * (visible in the Files app) and only the person's Apple ID can reach them; we
 * never see them.
 *
 * What's kept there:
 * - "Do It backup.json": everything, refreshed a minute after any change and
 *   whenever the app is closed.
 * - "Earlier copies/Do It backup <day>.json": one per day for the last week,
 *   so a mistake that got backed up can still be undone.
 * - "Earlier copies/Do It backup from before <day>.json": what was in iCloud
 *   before this install first saved there (another phone, or a reinstall where
 *   the person chose to start fresh). Never pruned.
 *
 * An empty app never saves (backupForCloud returns null), so a fresh install
 * can't replace a good backup with nothing.
 */

export const LATEST = 'Do It backup.json';
const EARLIER = 'Earlier copies';
const DAILY = /^Earlier copies\/Do It backup \d{4}-\d{2}-\d{2}\.json$/;
const KEEP_DAYS = 7;

const OFF_KEY = 'cloudBackup:off';
const AT_KEY = 'cloudBackup:at';
const DAY_KEY = 'cloudBackup:day';

/** Whether this build can use iCloud at all (iPhone, with the native part). */
export const cloudSupported = !!cloudNative;

export type CloudState = { kind: 'unsupported' } | { kind: 'off' } | { kind: 'unavailable' } | { kind: 'on'; at: number };

export async function cloudState(): Promise<CloudState> {
  if (!cloudNative) return { kind: 'unsupported' };
  if (await storage.read(OFF_KEY, false)) return { kind: 'off' };
  if (!(await cloudNative.isAvailable().catch(() => false))) return { kind: 'unavailable' };
  return { kind: 'on', at: await storage.read(AT_KEY, 0) };
}

export async function setCloudBackupOn(on: boolean) {
  await storage.write(OFF_KEY, !on, { quiet: true });
  if (on) await backUpToCloud({ force: true });
}

/** Small, fast fingerprint so an unchanged app doesn't rewrite the file. */
function fingerprint(json: string) {
  const body = json.replace(/"exportedAt":"[^"]*",/, '');
  let h = 5381;
  for (let i = 0; i < body.length; i++) h = ((h << 5) + h + body.charCodeAt(i)) | 0;
  return `${body.length}:${h}`;
}

let lastSaved: string | null = null;
let running: Promise<CloudResult> | null = null;

export type CloudResult = 'saved' | 'unchanged' | 'skipped' | 'unavailable' | 'failed';

/** Save everything to iCloud now. Never throws. */
export function backUpToCloud({ force = false } = {}): Promise<CloudResult> {
  if (running) return running.then(() => backUpToCloud({ force }));
  running = save(force)
    .catch((e) => {
      console.warn('[cloudBackup] backup failed', e);
      return 'failed' as const;
    })
    .finally(() => {
      running = null;
    });
  return running;
}

async function save(force: boolean): Promise<CloudResult> {
  if (!cloudNative || (await storage.read(OFF_KEY, false))) return 'skipped';
  const backup = backupForCloud();
  if (!backup) return 'skipped';
  const print = fingerprint(backup.json);
  if (!force && print === lastSaved) return 'unchanged';
  if (!(await cloudNative.isAvailable().catch(() => false))) return 'unavailable';

  const day = todayKey();
  // First save from this install: keep whatever is already there, in case it's
  // another phone's data or what someone had before reinstalling. If it can't be
  // checked yet (still downloading), try again later rather than risk it.
  if (!(await storage.read(AT_KEY, 0))) {
    const existing = await cloudNative.read(LATEST, 20);
    if (existing) await cloudNative.write(`${EARLIER}/Do It backup from before ${day} ${Date.now() % 100000}.json`, existing);
  }

  await cloudNative.write(LATEST, backup.json);
  await cloudNative.write(`${EARLIER}/Do It backup ${day}.json`, backup.json);
  lastSaved = print;
  await storage.write(AT_KEY, Date.now(), { quiet: true });

  // Once a day, drop daily copies older than a week.
  if ((await storage.read(DAY_KEY, '')) !== day) {
    await storage.write(DAY_KEY, day, { quiet: true });
    const dailies = (await cloudNative.list(10).catch(() => [])).filter((f) => DAILY.test(f.name)).sort((a, b) => b.name.localeCompare(a.name));
    await Promise.all(dailies.slice(KEEP_DAYS).map((f) => cloudNative!.remove(f.name).catch(() => {})));
  }
  return 'saved';
}

/** Backups in iCloud (from this phone or another), newest first. Empty if none or no iCloud. */
export async function findCloudBackups(timeoutSeconds = 8): Promise<CloudFile[]> {
  if (!cloudNative || !(await cloudNative.isAvailable().catch(() => false))) return [];
  const files = await cloudNative.list(timeoutSeconds).catch(() => []);
  // The main file first when it's as new as any copy (copies are written right after it).
  return files
    .filter((f) => f.name === LATEST || f.name.startsWith(`${EARLIER}/`))
    .sort((a, b) => (Math.abs(a.modifiedAt - b.modifiedAt) < 60_000 ? (a.name === LATEST ? -1 : b.name === LATEST ? 1 : 0) : b.modifiedAt - a.modifiedAt));
}

/** A backup's contents, downloading it from iCloud first if needed. */
export async function readCloudBackup(name: string): Promise<string | null> {
  if (!cloudNative) return null;
  return cloudNative.read(name, 45);
}

/**
 * After restoring from iCloud: what's there is already this data, so the first
 * save from here needn't keep an extra copy of it.
 */
export async function markRestoredFromCloud() {
  lastSaved = null;
  await storage.write(AT_KEY, Date.now(), { quiet: true });
}

export type { CloudFile };
