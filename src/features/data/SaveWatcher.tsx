import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { showDialog, showToast } from '@/components/ui';
import { t } from '@/lib/i18n';
import { onWriteError } from '@/lib/storage';
import { flush, onLoadProblem, receiveExternalChange, takeDailySnapshot } from '@/store/store';

/** How often, at most, a failed save is pointed out. */
const WARN_EVERY_MS = 60_000;

/**
 * Saves pending changes the moment the app leaves the screen (changes are
 * otherwise saved a quarter of a second later, which a quick swipe-away can
 * beat), and says so when a save fails instead of failing silently.
 *
 * Also keeps the daily restore point current, and on the web keeps several open
 * tabs from saving over each other and asks the browser not to clear the data.
 */
export function SaveWatcher() {
  useEffect(() => {
    const save = () => {
      flush()
        .then(() => takeDailySnapshot())
        .catch(() => {});
    };
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') save();
    });
    // Web: closing the tab or the home-screen app doesn't always report a state change.
    const web = Platform.OS === 'web' && typeof window !== 'undefined';
    // Another tab of the app saved something: take it in before this one saves.
    const onStorage = (e: StorageEvent) => receiveExternalChange(e.key, e.newValue);
    if (web) {
      window.addEventListener('pagehide', save);
      window.addEventListener('storage', onStorage);
      // Ask the browser to treat the data as important, so it isn't cleared to free up space.
      navigator.storage?.persist?.().catch(() => {});
    }

    let lastWarned = 0;
    const off = onWriteError(() => {
      const now = Date.now();
      if (now - lastWarned < WARN_EVERY_MS) return;
      lastWarned = now;
      showToast(t('Couldn’t save your latest changes. Your phone may be out of space.'), 'alert-circle-outline');
    });
    const offLoad = onLoadProblem(() => {
      showDialog({
        title: t('Some of your data didn’t load'),
        message: t('It’s still saved and nothing has been overwritten. Close and reopen Do It to try again.'),
        actions: [{ label: t('OK'), onPress: () => {} }],
      });
    });

    return () => {
      sub.remove();
      if (web) {
        window.removeEventListener('pagehide', save);
        window.removeEventListener('storage', onStorage);
      }
      off();
      offLoad();
    };
  }, []);

  return null;
}
