import { showDialog, showToast } from '@/components/ui';
import { pickBackup } from '@/lib/backup';
import { findCloudBackups, markRestoredFromCloud, readCloudBackup, type CloudFile } from '@/lib/cloudBackup';
import { t } from '@/lib/i18n';
import { NotABackupError, restoreAll } from '@/store/store';

type Restored = { tasks: number; habits: number };

interface Options {
  /** Ask before replacing what's on the phone (Profile). Onboarding has nothing to lose. */
  confirm: boolean;
  /** Shows a spinner while a backup is found, downloaded and read. */
  setBusy?: (busy: boolean) => void;
  onRestored?: (r: Restored) => void;
}

const when = (at: number) => new Date(at).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** How many iCloud backups to offer (the newest; the rest are in Files). */
const SHOW = 4;

/**
 * "Restore from a backup": offers the iCloud backups first (newest at the top),
 * then "Choose a file" for one saved to Files, AirDrop or email.
 */
export async function restoreFromBackup(opts: Options) {
  opts.setBusy?.(true);
  const cloud = await findCloudBackups().catch(() => [] as CloudFile[]);
  opts.setBusy?.(false);
  if (!cloud.length) return fromFile(opts);
  showDialog({
    title: t('Restore from a backup'),
    message: t('Your iCloud backups are listed newest first.'),
    actions: [
      ...cloud.slice(0, SHOW).map((f) => ({ label: t('iCloud · {when}', { when: when(f.modifiedAt) }), onPress: () => fromCloud(f, opts) })),
      { label: t('Choose a file'), onPress: () => fromFile(opts) },
    ],
  });
}

/**
 * On a fresh install: if iCloud has a backup, offer to bring it back straight
 * away, so someone on a new phone or after reinstalling doesn't start over.
 */
export async function offerCloudRestore(opts: Omit<Options, 'confirm'>) {
  const cloud = await findCloudBackups(10).catch(() => [] as CloudFile[]);
  if (!cloud.length) return;
  showDialog({
    title: t('Welcome back'),
    message: t('Your Do It backup from {when} is in iCloud. Bring everything back?', { when: when(cloud[0].modifiedAt) }),
    actions: [
      { label: t('Restore my data'), onPress: () => fromCloud(cloud[0], { ...opts, confirm: false }) },
      { label: t('Start fresh'), onPress: () => {} },
    ],
  });
}

async function fromCloud(file: CloudFile, opts: Options) {
  const go = async () => {
    opts.setBusy?.(true);
    showToast(t('Getting your backup from iCloud…'), 'cloud-download-outline');
    try {
      const text = await readCloudBackup(file.name);
      if (!text) throw new Error('missing');
      const r = await restoreAll(text);
      await markRestoredFromCloud();
      done(r, opts);
    } catch (e) {
      fail(e);
    } finally {
      opts.setBusy?.(false);
    }
  };
  if (opts.confirm) confirmThen(go);
  else await go();
}

async function fromFile(opts: Options) {
  const text = await pickBackup().catch(() => null);
  if (!text) return;
  const go = async () => {
    opts.setBusy?.(true);
    try {
      done(await restoreAll(text), opts);
    } catch (e) {
      fail(e);
    } finally {
      opts.setBusy?.(false);
    }
  };
  if (opts.confirm) confirmThen(go);
  else await go();
}

function confirmThen(go: () => void) {
  showDialog({
    title: t('Restore this backup?'),
    message: t('Everything on this phone will be replaced with what’s in the backup.'),
    actions: [{ label: t('Restore'), destructive: true, onPress: go }],
  });
}

function done(r: Restored, opts: Options) {
  showToast(t('Restored {tasks} plans and {habits} habits', { tasks: r.tasks, habits: r.habits }));
  opts.onRestored?.(r);
}

function fail(e: unknown) {
  showToast(e instanceof NotABackupError ? t('That file isn’t a Do It backup.') : t('Couldn’t restore that backup'), 'alert-circle-outline');
}
