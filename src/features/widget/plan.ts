import { isDueToday } from '@/features/habits/logic';
import { occurrencesOn } from '@/features/tasks/logic';
import { addDays, combine, formatDay, formatTime, type DayKey } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import { currentStreak } from '@/store/actions/stats';
import type { AppState } from '@/store/types';

/** What the home-screen widget shows. Plain data: the widget can't run app code. */
export interface TodayWidgetProps {
  day: string;
  left: number;
  headline: string;
  items: { title: string; time: string }[];
  more: string;
  empty: string;
  streak: string;
}

/** Props for one day. Tomorrow's streak counts up to today, since nothing is done yet. */
export function widgetPropsFor(state: AppState, day: DayKey, isToday: boolean): TodayWidgetProps {
  const { settings, stats } = state;
  const tasks = state.tasks.filter((x) => !x.deletedAt);
  const habits = state.habits.filter((h) => !h.deletedAt && !h.archived);
  const all = occurrencesOn(tasks, day);
  const open = all.filter((o) => !o.done);
  const habitsDue = habits.filter((h) => isDueToday(h, day, settings.weekStartsOn)).length;
  const left = open.length + habitsDue;
  const streak = currentStreak(stats.activeDays, isToday ? day : addDays(day, -1));
  const shown = open.slice(0, 3);
  const extra = left - shown.length;
  return {
    day: formatDay(day, { relative: false }),
    left,
    headline: left ? tn(left, '{n} thing left today', '{n} things left today') : t('Done'),
    items: shown.map((o) => ({ title: o.task.title, time: o.task.time ? formatTime(o.task.time, settings.use24h) : '' })),
    more: extra > 0 ? t('{n} more', { n: extra }) : '',
    empty: all.length || habits.length ? t('All done for today. Enjoy the quiet.') : t('Nothing planned'),
    streak: streak >= 2 ? t('{n}-day streak', { n: streak }) : '',
  };
}

/** Today now, then tomorrow from midnight, so the widget turns over without the app. */
export function widgetTimeline(state: AppState, today: DayKey, now = new Date()) {
  const tomorrow = addDays(today, 1);
  return [
    { date: now, props: widgetPropsFor(state, today, true) },
    { date: combine(tomorrow, '00:00'), props: widgetPropsFor(state, tomorrow, false) },
  ];
}
