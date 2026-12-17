import type { AppState } from '@/store/types';

/** Home-screen widgets are iOS only for now. */
export function syncWidget(_getState: () => AppState): Promise<void> {
  return Promise.resolve();
}

export function onWidgetTap(_fn: () => void) {
  return () => {};
}

/** iOS: show the Today card now, even outside its usual hours (it was just switched on). */
export function showTodayCardNow() {}
