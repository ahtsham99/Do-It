import { showToast } from '@/components/ui';
import { isMissed } from '@/features/tasks/logic';
import type { DayKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { setMissed, updateTask } from '@/store/actions/tasks';
import { getState } from '@/store/store';
import type { Task } from '@/store/types';

/**
 * "Missed" (swipe left on a plan, or Missed on the Due now card): own it
 * instead of deleting it. The plan stays on its day marked missed, stops
 * nudging, and counts in "missed this week". Undo puts it back as it was.
 */
export function missTask(task: Task, day: DayKey) {
  const wasDone = task.completedDates.includes(task.repeat === 'none' ? task.date : day);
  setMissed(task, day, true);
  showToast(t('Marked as missed. Own it, then plan the next one better.'), 'close-circle-outline', {
    label: t('Undo'),
    onPress: () => {
      const now = getState().tasks.find((x) => x.id === task.id);
      if (!now) return;
      setMissed(now, day, false);
      if (wasDone) {
        const again = getState().tasks.find((x) => x.id === task.id);
        const key = task.repeat === 'none' ? task.date : day;
        if (again && !again.completedDates.includes(key)) {
          // Put the tick back exactly as it was (no cheer, no streak change).
          updateTask(again.id, { completedDates: [...again.completedDates, key] });
        }
      }
    },
  });
}

/** "Not missed": the swipe action on a plan already marked missed. */
export function unmissTask(task: Task, day: DayKey) {
  if (!isMissed(task, day)) return;
  setMissed(task, day, false);
  showToast(t('No longer marked as missed.'), 'arrow-undo-outline');
}
