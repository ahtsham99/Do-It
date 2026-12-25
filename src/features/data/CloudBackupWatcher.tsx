import { useEffect } from 'react';
import { AppState } from 'react-native';

import { backUpToCloud, cloudSupported } from '@/lib/cloudBackup';
import { flush, getState, subscribe } from '@/store/store';

/** Save at most this long after a change, so a burst of edits makes one backup. */
const AFTER_CHANGE_MS = 60_000;

/**
 * Keeps the iCloud backup current: a minute after any change, and right away
 * when the app is closed or sent to the background. Waits until setup is done,
 * so a fresh install that's about to restore never saves over the backup.
 */
export function CloudBackupWatcher() {
  useEffect(() => {
    if (!cloudSupported) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ready = () => getState().hydrated && getState().settings.onboarded;
    const run = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (ready()) backUpToCloud().catch(() => {});
    };
    // Already waiting? That save will include this change too.
    const later = (ms = AFTER_CHANGE_MS) => {
      if (!timer) timer = setTimeout(run, ms);
    };

    later(5_000);
    const off = subscribe(() => later());
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' && ready()) {
        flush()
          .catch(() => {})
          .then(run);
      }
    });
    return () => {
      if (timer) clearTimeout(timer);
      off();
      sub.remove();
    };
  }, []);

  return null;
}
