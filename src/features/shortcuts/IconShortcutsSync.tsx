import { useEffect } from 'react';

import { useStore } from '@/store/store';

import { setIconShortcuts } from '../../../modules/icon-shortcuts/src/IconShortcutsModule';
import { iconShortcuts } from './iconShortcuts';

/**
 * Keeps the menu on the app's icon in the app's language, with the timer at
 * your usual length. Nothing there until setup is done, or after erasing everything.
 */
export function IconShortcutsSync() {
  const onboarded = useStore((s) => s.settings.onboarded);
  const focusMinutes = useStore((s) => s.settings.focusMinutes);

  // A change of language draws the app again from scratch, so this runs then too.
  useEffect(() => {
    setIconShortcuts(onboarded ? iconShortcuts(focusMinutes) : []).catch((e) => console.warn('[shortcuts]', e));
  }, [onboarded, focusMinutes]);

  return null;
}
