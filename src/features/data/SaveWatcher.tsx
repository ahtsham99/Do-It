import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { showToast } from '@/components/ui';
import { t } from '@/lib/i18n';
import { onWriteError } from '@/lib/storage';
import { flush } from '@/store/store';

/** How often, at most, a failed save is pointed out. */
const WARN_EVERY_MS = 60_000;

/**
 * Saves pending changes the moment the app leaves the screen (changes are
 * otherwise saved a quarter of a second later, which a quick swipe-away can
 * beat), and says so when a save fails instead of failing silently.
 */
export function SaveWatcher() {
  useEffect(() => {
    const save = () => {
      flush().catch(() => {});
    };
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') save();
    });
    // Web: closing the tab or the home-screen app doesn't always report a state change.
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    if (web) window.addEventListener('pagehide', save);

    let lastWarned = 0;
    const off = onWriteError(() => {
      const now = Date.now();
      if (now - lastWarned < WARN_EVERY_MS) return;
      lastWarned = now;
      showToast(t('Couldn’t save your latest changes. Your phone may be out of space.'), 'alert-circle-outline');
    });

    return () => {
      sub.remove();
      if (web) window.removeEventListener('pagehide', save);
      off();
    };
  }, []);

  return null;
}
