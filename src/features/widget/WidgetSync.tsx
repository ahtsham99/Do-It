import { useEffect } from 'react';
import { AppState } from 'react-native';

import { getState, useStore } from '@/store/store';

import { syncWidget } from './sync';

function run() {
  try {
    syncWidget(getState());
  } catch (e) {
    console.warn('[widget]', e);
  }
}

/** Keeps the home-screen widget in step with plans, habits and streaks. */
export function WidgetSync() {
  const tasks = useStore((s) => s.tasks);
  const habits = useStore((s) => s.habits);
  const stats = useStore((s) => s.stats);
  const settings = useStore((s) => s.settings);

  useEffect(() => {
    const id = setTimeout(run, 800);
    return () => clearTimeout(id);
  }, [tasks, habits, stats, settings]);

  useEffect(() => {
    // Leaving the app is the last chance to refresh before the user looks at the widget.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'background' || s === 'active') run();
    });
    return () => sub.remove();
  }, []);

  return null;
}
