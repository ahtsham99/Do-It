import { t } from '@/lib/i18n';
import { INBOX_LIST, type ReminderList } from '@/store/types';

/**
 * A list's name as shown. The main list is saved as "Reminders", which would
 * repeat the tab's title and switch, so it shows as "General" unless renamed.
 */
export const listLabel = (l: Pick<ReminderList, 'id' | 'name'>) => (l.id === INBOX_LIST && l.name === 'Reminders' ? t('General') : t(l.name));
