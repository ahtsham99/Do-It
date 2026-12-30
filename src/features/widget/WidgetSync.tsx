import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getState, useStore } from '@/store/store';

import { onWidgetTap, syncWidget } from './sync';

function run() {
  syncWidget(getState).catch((e) => console.warn('[widget]', e));
}

/** Keeps the home-screen widgets in step with the app, and brings ticks made on them into the app. */
export function WidgetSync() {
  const tasks = useStore((s) => s.tasks);
  const habits = useStore((s) => s.habits);
  const reminders = useStore((s) => s.reminders);
  const countdowns = useStore((s) => s.countdowns);
  const notes = useStore((s) => s.notes);
  const timer = useStore((s) => s.timer);
  const stats = useStore((s) => s.stats);
  const settings = useStore((s) => s.settings);

  useEffect(() => {
    const id = setTimeout(run, 800);
    return () => clearTimeout(id);
  }, [tasks, habits, reminders, countdowns, notes, timer, stats, settings]);

  useEffect(() => {
    // Opening the app picks up widget ticks; leaving it is the last chance to refresh the widgets.
    run();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' || s === 'active') run();
    });
    const off = onWidgetTap(run);
    return () => {
      sub.remove();
      off();
    };
  }, []);

  return null;
}
