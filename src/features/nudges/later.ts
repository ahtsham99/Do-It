import { showDialog, showToast } from '@/components/ui';
import type { Occurrence } from '@/features/tasks/logic';
import { addDays } from '@/lib/dates';
import { snoozeTask, updateTask } from '@/store/actions/tasks';
import { t } from '@/lib/i18n';

/** "Later" for a plan that's due now: push it back a bit, or to tomorrow. */
export function laterTask({ task, day }: Occurrence) {
  showDialog({
    title: t('Remind me again'),
    actions: [
      { label: t('In 15 minutes'), onPress: () => (snoozeTask(task.id, 15), showToast(t('We’ll remind you in 15 minutes.'), 'alarm-outline')) },
      { label: t('In 1 hour'), onPress: () => (snoozeTask(task.id, 60), showToast(t('We’ll remind you in an hour.'), 'alarm-outline')) },
      { label: t('In 3 hours'), onPress: () => (snoozeTask(task.id, 180), showToast(t('We’ll remind you in 3 hours.'), 'alarm-outline')) },
      ...(task.repeat === 'none'
        ? [{ label: t('Tomorrow'), onPress: () => (updateTask(task.id, { date: addDays(day, 1), snoozedUntil: null }), showToast(t('Moved to tomorrow.'), 'calendar-outline')) }]
        : []),
    ],
  });
}
