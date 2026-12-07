import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { startTimer } from '@/store/actions/timer';
import { getState, useStore } from '@/store/store';

import { onWidgetTap, syncWidget } from './sync';

let initialUrlSeen = false;

function run() {
  syncWidget(getState).catch((e) => console.warn('[widget]', e));
}

/** "doit:///focus?widgetStart=25" from the Focus widget: start that session unless one is already going. */
export function startFromWidgetUrl(url: string | null) {
  if (!url) return false;
  const m = /[?&]widgetStart=(\d{1,3})(?:&|$)/.exec(url);
  if (!m) return false;
  const minutes = Math.min(180, Math.max(1, Number(m[1])));
  if (getState().timer.status !== 'idle') return false;
  startTimer({ minutes, mode: 'focus' });
  return true;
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

  useEffect(() => {
    // Only once per launch: this component remounts when the language changes.
    if (!initialUrlSeen) {
      initialUrlSeen = true;
      Linking.getInitialURL().then(startFromWidgetUrl).catch(() => {});
    }
    const sub = Linking.addEventListener('url', ({ url }) => startFromWidgetUrl(url));
    return () => sub.remove();
  }, []);

  return null;
}
