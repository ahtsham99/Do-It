import { dueSince } from '@/features/nudges/due';
import { isDue } from '@/features/reminders/logic';
import { occursOn } from '@/features/tasks/logic';
import { toKey, type DayKey } from '@/lib/dates';
import type { AppState } from '@/store/types';

import type { NotificationTarget } from './plan';

const DAY_MS = 24 * 60 * 60_000;

const plan = (id: string, day: DayKey) => `${id}:${day}`;
const reminder = (id: string) => `ri:${id}`;

/** What a notification is about. The follow-ups on one plan are all about that plan, so together they count as one. */
export function about(id: string, target?: NotificationTarget): string {
  if (!target) return id;
  return target.kind === 'task' ? plan(target.id, target.day) : reminder(target.id);
}

/** A notification that has come in (or will): what it's about, and when. */
export interface Arrival {
  about: string;
  at: number;
}

/**
 * The number on the app's icon at a moment. It counts:
 * - everything that's due then, the same as the "Due now" alert and its bell in
 *   the app (so not what was ticked, missed, snoozed or closed with ✕);
 * - what else has come in since the app was last open, like "Good morning" or
 *   "Plan tomorrow". Opening the app clears those, and so does a day going by,
 *   so the number never runs up on someone who hasn't looked for a week.
 */
export function badgeAt({ tasks, reminders }: Pick<AppState, 'tasks' | 'reminders'>, moment: Date, arrivals: Arrival[]): number {
  const now = moment.getTime();
  const day = toKey(moment);
  const waiting = new Set<string>();
  for (const x of tasks) if (occursOn(x, day) && dueSince(x, day, now) !== null) waiting.add(plan(x.id, day));
  for (const r of reminders) if (isDue(r, now)) waiting.add(reminder(r.id));
  for (const a of arrivals) if (a.at <= now && now - a.at < DAY_MS) waiting.add(a.about);
  return waiting.size;
}
