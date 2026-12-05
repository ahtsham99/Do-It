import type { AppState } from '@/store/types';
import { todayKey } from '@/lib/dates';

import TodayWidget from './TodayWidget';
import { widgetTimeline } from './plan';

let last = '';

/** Push today's (and tomorrow's) summary to the home-screen widget when it changed. */
export function syncWidget(state: AppState) {
  const entries = widgetTimeline(state, todayKey());
  const key = JSON.stringify(entries.map((e) => [e.date.toDateString(), e.props]));
  if (key === last) return;
  TodayWidget.updateTimeline(entries);
  last = key;
}
