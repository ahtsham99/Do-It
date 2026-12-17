import { router } from 'expo-router';

import { EdgeSwipeBack, IconButton, Screen } from '@/components/ui';
import { SettingsBody } from '@/features/settings/SettingsBody';
import { t } from '@/lib/i18n';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

export default function SettingsScreen() {
  return (
    // Swipe in from the edge to close, like the close button.
    <EdgeSwipeBack onBack={close}>
      <Screen title={t('Settings')} subtitle={t('Just enough, nothing more.')} right={<IconButton icon="close" label={t('Close settings')} size={20} onPress={close} />}>
        <SettingsBody />
      </Screen>
    </EdgeSwipeBack>
  );
}
