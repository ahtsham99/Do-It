import { useMemo } from 'react';

import { showDialog, showToast } from '@/components/ui';
import { useNow } from '@/features/nudges/useNow';
import { addDays, combine, formatTime, todayKey } from '@/lib/dates';
import { snoozeReminder, updateReminder } from '@/store/actions/reminders';
import { useReminders } from '@/store/hooks';
import type { ReminderItem } from '@/store/types';

import { isDue } from './logic';
import { t } from '@/lib/i18n';

/** Reminders whose time has come (re-checked every minute). */
export function useDueReminders() {
  const now = useNow();
  const items = useReminders();
  return useMemo(() => items.filter((r) => isDue(r, now.getTime())).sort((a, b) => (a.remindAt ?? 0) - (b.remindAt ?? 0)), [items, now]);
}

/** "Later" for a reminder that's due now. */
export function laterReminder(item: ReminderItem, use24h: boolean) {
  showDialog({
    title: t('Remind me again'),
    actions: [
      { label: t('In 15 minutes'), onPress: () => (snoozeReminder(item.id, 15), showToast(t('We’ll remind you in 15 minutes.'), 'alarm-outline')) },
      { label: t('In 1 hour'), onPress: () => (snoozeReminder(item.id, 60), showToast(t('We’ll remind you in an hour.'), 'alarm-outline')) },
      { label: t('This evening'), onPress: () => (updateReminder(item.id, { snoozedUntil: Math.max(combine(todayKey(), '18:00').getTime(), Date.now() + 15 * 60_000) }), showToast(t('We’ll remind you this evening.'), 'alarm-outline')) },
      { label: t('Tomorrow morning'), onPress: () => (updateReminder(item.id, { snoozedUntil: combine(addDays(todayKey(), 1), '09:00').getTime() }), showToast(t('We’ll remind you tomorrow at {time}.', { time: formatTime('09:00', use24h) }), 'alarm-outline')) },
    ],
  });
}
