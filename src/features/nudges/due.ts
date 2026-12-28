import { isClosed } from '@/features/tasks/logic';
import { combine, toKey, type DayKey } from '@/lib/dates';
import type { Task } from '@/store/types';

/** When a plan's alert went off on `day`: the end of its snooze, or its reminder. Null while that's still to come. */
function wentOff(task: Task, day: DayKey, now: number): number | null {
  const snooze = task.snoozedUntil;
  // Snoozed: hidden until the snooze ends, then it comes back even without a reminder set.
  if (snooze && snooze > now) return null;
  if (snooze && toKey(new Date(snooze)) === day) return snooze;
  if (task.reminder == null) return null;
  const at = combine(day, task.time ?? '09:00').getTime() - task.reminder * 60_000;
  // Its time had already gone by when the plan was added (e.g. a 9am starter plan
  // added during evening setup): don't pop it up as "Due now" straight away.
  if (task.createdAt && at < task.createdAt) return null;
  return at <= now ? at : null;
}

/**
 * Since when a plan that's on `day` has been due, or null when it isn't: still
 * to come, ticked, missed, snoozed or closed with ✕.
 *
 * The "Due now" alert, its bell and the number on the app's icon all go by
 * this, so they can't disagree.
 */
export function dueSince(task: Task, day: DayKey, now: number): number | null {
  if (isClosed(task, day)) return null;
  const at = wentOff(task, day, now);
  return at !== null && at > (task.alertClosedAt ?? 0) ? at : null;
}
