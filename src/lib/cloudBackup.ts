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
 * - "Do It backup <id>.json": everything, refreshed a minute after any change
 *   and whenever the app is closed.
 * - "Earlier copies/Do It backup <day> <id>.json": one per day for the last
 *   week, so a mistake that got backed up can still be undone.
 *
 * <id> is this install's own. Each install only ever writes and tidies its own
 * files, so a second iPhone, or someone who reinstalls and starts fresh, can
 * never replace another backup, even one iCloud hasn't told this phone about.
 *
 * An empty app never saves (backupForCloud returns null), so a fresh install
 * can't replace a good backup with nothing.
 */

const EARLIER = 'Earlier copies';
const LATEST = /^Do It backup [a-z0-9]+\.json$/;
const ANY_DAILY = /^Earlier copies\/Do It backup \d{4}-\d{2}-\d{2} [a-z0-9]+\.json$/;
const KEEP_DAYS = 7;

const OFF_KEY = 'cloudBackup:off';
const ID_KEY = 'cloudBackup:id';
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

/** This install's own id. Null if it couldn't be kept, as a new one each time would pile up files. */
async function installId(): Promise<string | null> {
  const known = await storage.read(ID_KEY, '');
  if (known) return known;
  const id = Math.random().toString(36).slice(2, 8).padEnd(6, '0');
  return (await storage.write(ID_KEY, id, { quiet: true })) ? id : null;
}

async function save(force: boolean): Promise<CloudResult> {
  if (!cloudNative || (await storage.read(OFF_KEY, false))) return 'skipped';
  const backup = backupForCloud();
  if (!backup) return 'skipped';
  const print = fingerprint(backup.json);
  if (!force && print === lastSaved) return 'unchanged';
  if (!(await cloudNative.isAvailable().catch(() => false))) return 'unavailable';

  const id = await installId();
  if (!id) return 'failed';
  const day = todayKey();
  await cloudNative.write(`Do It backup ${id}.json`, backup.json);
  await cloudNative.write(`${EARLIER}/Do It backup ${day} ${id}.json`, backup.json);
  lastSaved = print;
  await storage.write(AT_KEY, Date.now(), { quiet: true });

  // Once a day, drop this install's daily copies older than a week.
  if ((await storage.read(DAY_KEY, '')) !== day) {
    await storage.write(DAY_KEY, day, { quiet: true });
    const dailies = (await cloudNative.list(10).catch(() => [])).filter((f) => ANY_DAILY.test(f.name) && f.name.endsWith(` ${id}.json`)).sort((a, b) => b.name.localeCompare(a.name));
    await Promise.all(dailies.slice(KEEP_DAYS).map((f) => cloudNative!.remove(f.name).catch(() => {})));
  }
  return 'saved';
}

/** Whether iCloud Drive can be reached: signed in, with it on for Do It. */
export async function cloudReachable(): Promise<boolean> {
  return !!cloudNative && cloudNative.isAvailable().catch(() => false);
}

/** One of the once-a-day copies, rather than an up-to-date backup. */
export const isEarlierCopy = (f: CloudFile) => ANY_DAILY.test(f.name);

/** Backups in iCloud (from this phone or another), up-to-date ones first. Empty if none or no iCloud. */
export async function findCloudBackups(timeoutSeconds = 8): Promise<CloudFile[]> {
  if (!cloudNative || !(await cloudReachable())) return [];
  const files = await cloudNative.list(timeoutSeconds).catch(() => []);
  // Each install's up-to-date backup first, then the daily copies.
  const isLatest = (f: CloudFile) => LATEST.test(f.name);
  return files
    .filter((f) => isLatest(f) || ANY_DAILY.test(f.name))
    .sort((a, b) => Number(isLatest(b)) - Number(isLatest(a)) || b.modifiedAt - a.modifiedAt);
}

/** A backup's contents, downloading it from iCloud first if needed. */
export async function readCloudBackup(name: string): Promise<string | null> {
  if (!cloudNative) return null;
  return cloudNative.read(name, 45);
}

export type { CloudFile };
