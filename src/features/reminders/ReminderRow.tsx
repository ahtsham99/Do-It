import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Checkbox, Icon, SqueezePress, SwipeToDelete, Text, showToast } from '@/components/ui';
import { addDays, combine, todayKey } from '@/lib/dates';
import { deleteReminder, toggleReminder, updateReminder } from '@/store/actions/reminders';
import { useSettings } from '@/store/hooks';
import type { ReminderItem } from '@/store/types';
import { radius, space, useTheme } from '@/theme';

import { useNow } from '@/features/nudges/useNow';
import { Spotlight } from '@/features/spotlight/Spotlight';

import { whenLabel } from './logic';
import { t } from '@/lib/i18n';

export function ReminderRow({
  item,
  listName,
  last,
  onOpen,
  onLongPress,
  shopping,
}: {
  item: ReminderItem;
  listName?: string;
  last?: boolean;
  onOpen?: (item: ReminderItem) => void;
  onLongPress?: (item: ReminderItem) => void;
  /** Shopping items swipe to delete only (no flag or snooze). */
  shopping?: boolean;
}) {
  const { c } = useTheme();
  const { use24h } = useSettings();
  const now = useNow().getTime();
  const late = !item.done && !!item.remindAt && item.remindAt < now;
  const meta = [item.remindAt ? whenLabel(item.snoozedUntil && item.snoozedUntil > now ? item.snoozedUntil : item.remindAt, use24h) : null, listName].filter(Boolean);
  return (
    <Spotlight target={{ kind: 'reminder', id: item.id }} inset={-2} rounded={radius.sm}>
    <SwipeToDelete
      borderRadius={0}
      onComplete={() => toggleReminder(item)}
      actions={
        shopping || item.done
          ? undefined
          : [
              { label: item.flagged ? t('Unflag') : t('Flag'), icon: item.flagged ? 'flag-outline' : 'flag', color: FLAG, onPress: () => updateReminder(item.id, { flagged: !item.flagged }) },
              {
                label: t('Tomorrow'),
                icon: 'moon',
                color: '#4A6B8A',
                onPress: () => {
                  updateReminder(item.id, { remindAt: combine(addDays(todayKey(), 1), '09:00').getTime(), snoozedUntil: null });
                  showToast(t('Moved to tomorrow'), 'moon-outline');
                },
              },
            ]
      }
      done={item.done}
      onDelete={() => {
        deleteReminder(item.id);
        showToast(t('Deleted “{title}”', { title: item.title.length > 28 ? `${item.title.slice(0, 27)}…` : item.title }), 'trash-outline', {
          label: t('Undo'),
          onPress: () => updateReminder(item.id, { deletedAt: null }),
        });
      }}>
      <View style={[styles.row, { backgroundColor: c.surface }, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
        <Checkbox checked={item.done} onToggle={() => toggleReminder(item)} label={t('Done: {title}', { title: item.title })} />
        <SqueezePress haptic={false} outerStyle={{ flex: 1 }} style={{ flex: 1, gap: 2 }} onLongPress={onLongPress ? () => onLongPress(item) : undefined} onPress={() => (onOpen ? onOpen(item) : router.push({ pathname: '/reminder', params: { id: item.id } }))}>
          <Text numberOfLines={2} tone={item.done ? 'faint' : 'default'} style={[{ fontWeight: '500' }, item.done && { textDecorationLine: 'line-through' }]}>
            {item.title}
          </Text>
          {meta.length > 0 && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              {item.remindAt ? <Icon name="notifications-outline" size={12} color={late ? c.danger : c.textFaint} /> : null}
              <Text variant="small" tone={late ? 'danger' : 'muted'} numberOfLines={1}>
                {meta.join(' · ')}
              </Text>
            </View>
          )}
          {item.notes ? (
            <Text variant="small" tone="faint" numberOfLines={1}>
              {item.notes}
            </Text>
          ) : null}
        </SqueezePress>
        {item.flagged && !item.done ? <Icon name="flag" size={14} color={FLAG} /> : null}
      </View>
    </SwipeToDelete>
    </Spotlight>
  );
}

/** The flag's colour, the same in light and dark. */
export const FLAG = '#D9822B';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm + 2, minHeight: 48 },
});
