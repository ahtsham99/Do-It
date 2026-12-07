import { addUserInteractionListener } from 'expo-widgets';

import { todayKey } from '@/lib/dates';
import { applyWidgetTaps } from '@/store/actions/widget';
import type { AppState } from '@/store/types';

import CountdownWidget from './CountdownWidget';
import FocusWidget from './FocusWidget';
import HabitsWidget from './HabitsWidget';
import NotesWidget from './NotesWidget';
import RemindersWidget from './RemindersWidget';
import StreakWidget from './StreakWidget';
import TodayWidget from './TodayWidget';
import { collectActions, countdownTimeline, focusTimeline, habitsTimeline, notesTimeline, remindersTimeline, streakTimeline, widgetTimeline } from './plan';

type Entry = { date: Date; props: object };
type AnyWidget = { updateTimeline(entries: Entry[]): void; getTimeline(): Promise<{ props?: object | null }[]> };

/** Widgets whose rows can be ticked; their timelines may hold taps not yet in the app. */
const TAPPABLE: AnyWidget[] = [TodayWidget, HabitsWidget, RemindersWidget] as unknown as AnyWidget[];

const last = new Map<string, string>();
let chain: Promise<unknown> = Promise.resolve();

/**
 * Copy ticks made on the widgets into the app. Must run before any widget is
 * redrawn, because redrawing replaces the widget's timeline (and its taps).
 * Returns true if there were taps, so the caller redraws even if nothing changed.
 */
async function drain(): Promise<boolean> {
  const timelines = await Promise.all(TAPPABLE.map((w) => w.getTimeline().catch(() => [])));
  const actions = collectActions(timelines as { props?: { queue?: unknown } | null }[][]);
  if (!actions.length) return false;
  applyWidgetTaps(actions);
  return true;
}

function push(name: string, widget: AnyWidget, entries: Entry[], force: boolean) {
  const key = JSON.stringify(entries.map((e) => [e.date.getTime() > Date.now() ? e.date.toISOString() : 'now', e.props]));
  if (!force && last.get(name) === key) return;
  widget.updateTimeline(entries);
  last.set(name, key);
}

/**
 * Bring widget taps in, then redraw every widget from the app's data.
 * Runs one at a time so two syncs can't interleave and lose a tap.
 */
export function syncWidget(getState: () => AppState): Promise<void> {
  const run = async () => {
    if (!getState().hydrated) return;
    const hadTaps = await drain();
    const state = getState();
    const today = todayKey();
    push('TodayWidget', TodayWidget as unknown as AnyWidget, widgetTimeline(state, today), hadTaps);
    push('HabitsWidget', HabitsWidget as unknown as AnyWidget, habitsTimeline(state, today), hadTaps);
    push('RemindersWidget', RemindersWidget as unknown as AnyWidget, remindersTimeline(state, today), hadTaps);
    push('CountdownWidget', CountdownWidget as unknown as AnyWidget, countdownTimeline(state, today), false);
    push('StreakWidget', StreakWidget as unknown as AnyWidget, streakTimeline(state, today), false);
    push('NotesWidget', NotesWidget as unknown as AnyWidget, notesTimeline(state), false);
    push('FocusWidget', FocusWidget as unknown as AnyWidget, focusTimeline(state), false);
  };
  const next = chain.then(run, run);
  chain = next.catch(() => {});
  return next;
}

/** Called when a widget button is tapped while the app happens to be running. */
export function onWidgetTap(fn: () => void) {
  const sub = addUserInteractionListener(() => fn());
  return () => sub.remove();
}
