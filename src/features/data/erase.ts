import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { markEraseBegun, markEraseDone, whenWelcomeReady } from '@/features/intro/welcomeReady';
import { deviceVariant, loadLanguage } from '@/lib/i18n';
import { resetAll } from '@/store/store';

/** The page over the app during an erase (EraseCover): coming in, lifting off again, or not there. */
type Cover = 'in' | 'out' | null;

let cover: Cover = null;
let arrived = () => {};
const listeners = new Set<() => void>();

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function set(next: Cover) {
  cover = next;
  listeners.forEach((l) => l());
}

export const useEraseCover = () =>
  useSyncExternalStore(
    subscribe,
    () => cover,
    () => null,
  );
/** True from the moment an erase begins until the welcome screen is there to see. */
export const useErasing = () => useEraseCover() !== null;

/** EraseCover says it's all the way in, or all the way out. */
export const eraseCoverArrived = () => arrived();

/** The cover takes a fraction of a second. If it can't be drawn for some reason, the erase goes on without it. */
const COVER_MAX_MS = 1000;

const move = (to: 'in' | 'out') =>
  new Promise<void>((resolve) => {
    const id = setTimeout(resolve, COVER_MAX_MS);
    arrived = () => {
      clearTimeout(id);
      resolve();
    };
    set(to);
  });

/**
 * "Erase everything", then straight to the welcome screen. A page in the welcome screen's own navy comes over the app
 * first, so nobody watches the app colour fall back to green or the open pages close, and it lifts once the welcome
 * screen is drawn. Without it the erased app stayed on Settings until you left that page yourself.
 *
 * False if that failed: the cover lifts off Settings again, and the app still has everything it had open.
 */
export async function eraseEverything(): Promise<boolean> {
  if (cover) return true;
  markEraseBegun();
  await move('in');
  let erased = true;
  try {
    // An erase also brings back the phone's own language. With its words at hand, the app is redrawn only once for it.
    await loadLanguage(deviceVariant().lang);
    await resetAll();
    // From Arabic to English (or back) the phone restarts the app, which would open the page of an earlier link again.
    Linking.clearInitialURL();
    // The tabs send anyone who isn't set up to the welcome screen (app/(tabs)/_layout), as soon as they're in front.
    if (router.canDismiss()) router.dismissAll();
    await whenWelcomeReady();
  } catch (e) {
    console.warn('[erase] could not erase everything', e);
    erased = false;
  }
  await move('out');
  set(null);
  markEraseDone();
  return erased;
}
