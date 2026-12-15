import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useGoneItem } from '@/hooks/useGoneItem';
import { SheetHeader, SheetScreen } from '@/components/ui';
import { ReminderForm } from '@/features/reminders/ReminderForm';
import { useStore } from '@/store/store';
import { space } from '@/theme';
import { t } from '@/lib/i18n';

/** Reminder editor (used from notifications and links), shown as a sheet. */
export default function ReminderEditor() {
  const params = useLocalSearchParams<{ id?: string; listId?: string; quick?: string }>();
  const existing = useStore((s) => s.reminders.find((r) => r.id === params.id && !r.deletedAt));
  useGoneItem(params.id, !!existing, '/reminders');
  const close = () => (router.canGoBack() ? router.back() : router.replace('/reminders'));

  return (
    <SheetScreen>
      <ReminderForm
        existing={existing}
        defaultListId={params.listId}
        autoFocus={!existing && params.quick === '1'}
        onDone={close}
        contentStyle={{ padding: space.lg, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' }}
        header={(save, canSave) => (
          <View>
            <SheetHeader title={existing ? t('Reminder') : t('New reminder')} onSave={save} canSave={canSave} />
          </View>
        )}
      />
    </SheetScreen>
  );
}
