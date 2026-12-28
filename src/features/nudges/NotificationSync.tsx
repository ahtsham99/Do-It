import { useEffect } from 'react';
import { AppState } from 'react-native';

import { configureNotifications, markSeen, requestNotificationPermission, rescheduleAll } from '@/lib/notifications';
import { getState, useStore } from '@/store/store';

let running = false;
let again = false;

/**
 * One reschedule at a time. A change that comes in while one is running asks
 * for another run with the latest data, so an older, slower run can never
 * put back a notification for something already done.
 */
async function sync() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    do {
      again = false;
      await rescheduleAll(getState()).catch((e) => console.warn('[notifications]', e));
    } while (again);
  } finally {
    running = false;
  }
}

/** Keeps scheduled local notifications, and the number on the app's icon, in step with tasks and settings. */
export function NotificationSync() {
  const tasks = useStore((s) => s.tasks);
  const settings = useStore((s) => s.settings);
  const stats = useStore((s) => s.stats);
  const timer = useStore((s) => s.timer);
  const goals = useStore((s) => s.goals);
  const reminders = useStore((s) => s.reminders);
  const habits = useStore((s) => s.habits);

  useEffect(() => configureNotifications(), []);
  // TEST BUILD ONLY
  useEffect(() => {
    requestNotificationPermission().then(() => sync());
  }, []);

  useEffect(() => {
    const id = setTimeout(sync, 800);
    return () => clearTimeout(id);
  }, [tasks, settings, stats, timer, goals, reminders, habits]);

  useEffect(() => {
    let open = AppState.currentState === 'active';
    if (open) markSeen();
    const sub = AppState.addEventListener('change', (s) => {
      // Also on the way out: the icon is about to show, and what came in while the app was open has been seen.
      if (open || s === 'active') markSeen();
      open = s === 'active';
      sync();
    });
    return () => sub.remove();
  }, []);

  return null;
}
