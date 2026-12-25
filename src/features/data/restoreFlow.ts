import { showDialog, showToast } from '@/components/ui';
import { whenLabel } from '@/features/reminders/logic';
import { whenIntroDone } from '@/features/intro/welcomeReady';
import { pickBackup } from '@/lib/backup';
import { cloudReachable, cloudSupported, findCloudBackups, isEarlierCopy, readCloudBackup, type CloudFile } from '@/lib/cloudBackup';
import { t } from '@/lib/i18n';
import { NotABackupError, getState, restoreAll } from '@/store/store';

type Restored = { tasks: number; habits: number };

interface Options {
  /** Ask before replacing what's on the phone (Profile). Onboarding has nothing to lose. */
  confirm: boolean;
  /** Shows a spinner while a backup is found, downloaded and read. */
  setBusy?: (busy: boolean) => void;
  onRestored?: (r: Restored) => void;
}

const when = (at: number) => whenLabel(at, getState().settings.use24h);

/** How many iCloud backups to offer (the newest; the rest are in Files). */
const SHOW = 6;
/** A new phone can take a few seconds to hear from iCloud what's saved there. */
const LOOKS = 5;
const LOOK_AGAIN_MS = 4_000;

/**
 * "Restore from a backup": iCloud, or a file saved to Files, AirDrop or email.
 * Without iCloud (Android, the web) it goes straight to the file.
 */
export async function restoreFromBackup(opts: Options) {
  if (!cloudSupported) return fromFile(opts);
  showDialog({
    title: t('Restore from a backup'),
    actions: [
      { label: t('Restore from iCloud'), onPress: () => pickFromCloud(opts) },
      { label: t('Choose a backup file'), onPress: () => fromFile(opts) },
    ],
  });
}

/** Lists what's in iCloud, or says what to do when there's nothing to show. */
async function pickFromCloud(opts: Options) {
  const instead = [
    { label: t('Try again'), onPress: () => pickFromCloud(opts) },
    { label: t('Choose a backup file'), onPress: () => fromFile(opts) },
  ];
  opts.setBusy?.(true);
  showToast(t('Looking in iCloud…'), 'cloud-outline');
  const on = await cloudReachable();
  const cloud = on ? await findCloudBackups().catch(() => [] as CloudFile[]) : [];
  opts.setBusy?.(false);
  if (!on) {
    showDialog({
      title: t('iCloud is off for Do It'),
      message: t('Open your iPhone’s Settings, tap your name, then iCloud. Turn on iCloud Drive, and Do It in the list of apps. Then come back and try again.'),
      actions: instead,
    });
    return;
  }
  if (!cloud.length) {
    showDialog({
      title: t('No backup in iCloud yet'),
      message: t('Check this iPhone uses the same Apple ID as before. On a new phone, iCloud can need a few minutes to catch up.'),
      actions: instead,
    });
    return;
  }
  showDialog({
    title: t('Restore from iCloud'),
    actions: cloud.slice(0, SHOW).map((f) => ({
      label: isEarlierCopy(f) ? t('Earlier copy · {when}', { when: when(f.modifiedAt) }) : t('iCloud · {when}', { when: when(f.modifiedAt) }),
      onPress: () => fromCloud(f, opts),
    })),
  });
}

/**
 * On a fresh install: if iCloud has a backup, offer to bring it back straight
 * away, so someone on a new phone or after reinstalling doesn't start over.
 *
 * Asks only while `wanted` says so: once setup is finished there's new data that
 * a late answer mustn't replace.
 */
export async function offerCloudRestore({ wanted, ...opts }: Omit<Options, 'confirm'> & { wanted: () => boolean }) {
  if (!cloudSupported) return;
  let cloud: CloudFile[] = [];
  for (let i = 0; i < LOOKS && wanted(); i++) {
    if (i) await new Promise((r) => setTimeout(r, LOOK_AGAIN_MS));
    cloud = await findCloudBackups(10).catch(() => [] as CloudFile[]);
    if (cloud.length) break;
  }
  if (!cloud.length) return;
  await whenIntroDone();
  if (!wanted()) return;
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
