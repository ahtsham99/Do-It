import { StyleSheet, View } from 'react-native';

import { BottomSheet, Press, Text } from '@/components/ui';
import type { ReminderItem } from '@/store/types';
import { space, useTheme } from '@/theme';

import { ReminderForm } from './ReminderForm';
import { t } from '@/lib/i18n';

/**
 * Slide-up sheet for adding (or editing) a reminder: everything on one card,
 * typing starts straight away. Drag the handle down or tap outside to close.
 */
export function ReminderSheet({ visible, onClose, defaultListId, existing, draft }: { visible: boolean; onClose: () => void; defaultListId?: string; existing?: ReminderItem; draft?: string }) {
  const { c } = useTheme();
  return (
    <BottomSheet visible={visible} onClose={onClose} background={c.bg}>
      <ReminderForm
        existing={existing}
        draft={draft}
        defaultListId={defaultListId}
        onDone={onClose}
        contentStyle={{ padding: space.lg, paddingTop: space.sm }}
        header={(save, canSave) => (
          <View style={styles.top}>
            <View style={[styles.grabber, { backgroundColor: c.border }]} />
            <View style={styles.header}>
              <Press onPress={onClose} hitSlop={10} style={{ minWidth: 64 }}>
                <Text tone="muted">{t('Cancel')}</Text>
              </Press>
              <Text variant="bodyStrong">{existing ? t('Reminder') : t('New reminder')}</Text>
              <Press onPress={save} disabled={!canSave} hitSlop={10} style={{ minWidth: 64, alignItems: 'flex-end' }}>
                <Text tone="accent" style={{ fontWeight: '600', opacity: canSave ? 1 : 0.35 }}>
                  {existing ? t('Save') : t('Add')}
                </Text>
              </Press>
            </View>
          </View>
        )}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  top: { paddingTop: space.sm },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.lg, height: 48 },
});
