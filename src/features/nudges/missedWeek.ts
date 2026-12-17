import { occurrencesInRange, type Occurrence } from '@/features/tasks/logic';
import { addDays, type DayKey } from '@/lib/dates';
import type { Task } from '@/store/types';

export interface MissedWeek {
  /** Missed in the last 7 days, today included. */
  thisWeek: number;
  /** Missed in the 7 days before that. */
  lastWeek: number;
  /** Plans that came up in the last 7 days (done, missed or still open). */
  planned: number;
  /** The plans missed this week, newest first. */
  items: Occurrence[];
}

/** How many plans were marked missed this week and last, for "Your progress". */
export function missedWeek(tasks: Task[], today: DayKey): MissedWeek {
  const live = tasks.filter((x) => !x.deletedAt);
  const week = occurrencesInRange(live, addDays(today, -6), 7);
  const before = occurrencesInRange(live, addDays(today, -13), 7);
  const items = week.filter((o) => o.missed).reverse();
  return { thisWeek: items.length, lastWeek: before.filter((o) => o.missed).length, planned: week.length, items };
}
