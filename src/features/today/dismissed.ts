import { useSyncExternalStore } from 'react';

/** Due-now alerts closed with ✕ this session, as `taskId:day` (they come back tomorrow or after a restart). */
export const dismissed = new Set<string>();

const listeners = new Set<() => void>();
let version = 0;

export function dismiss(key: string) {
  dismissed.add(key);
  version++;
  listeners.forEach((l) => l());
}

/** Re-renders when something is dismissed. */
export function useDismissed() {
  useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => version,
  );
  return dismissed;
}
