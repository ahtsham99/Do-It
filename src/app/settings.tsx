import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { SettingsBody } from '@/features/settings/SettingsBody';
import { t } from '@/lib/i18n';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Settings slides in over Today like an iOS page: swipe back (or tap ‹ Today) to return. */
export default function SettingsScreen() {
  return (
    <Screen onBack={close} backLabel={t('Today')} title={t('Settings')} subtitle={t('Just enough, nothing more.')}>
      <SettingsBody />
    </Screen>
  );
}
