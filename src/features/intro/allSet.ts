import { startQueuedTour } from '@/features/tour/tour';

/** Opens the one-time "You're all set" burst after first setup (see AllSetHost). */
let open = false;
const listeners = new Set<() => void>();

export function showAllSet() {
  open = true;
  listeners.forEach((l) => l());
}

export function hideAllSet() {
  open = false;
  listeners.forEach((l) => l());
  // First setup: the app tour follows.
  startQueuedTour();
}

export const allSetOpen = () => open;

export function subscribeAllSet(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
