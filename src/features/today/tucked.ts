import { useSyncExternalStore } from 'react';

/**
 * Due-now alerts slid up out of the way, and the bell that stands in for them.
 * Only while the app stays open: after a restart the alert shows itself again.
 */
let keys: ReadonlySet<string> = new Set();
let waiting = 0;
let rangAt = 0;

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Slide these alerts away (none: they all come back down). */
export function tuck(alerts: string[]) {
  keys = new Set(alerts);
  changed();
}

/** The number on the bell, 0 for no bell. Set by the Due now banner, which knows what's due. */
export function setWaiting(n: number) {
  if (n === waiting) return;
  if (!waiting) rangAt = Date.now();
  waiting = n;
  changed();
}

export const useTucked = () =>
  useSyncExternalStore(
    subscribe,
    () => keys,
    () => keys,
  );

export const useWaiting = () =>
  useSyncExternalStore(
    subscribe,
    () => waiting,
    () => waiting,
  );

/** The bell has only just appeared (it doesn't ring again on every tab you open later). */
export const justRang = () => Date.now() - rangAt < 600;
