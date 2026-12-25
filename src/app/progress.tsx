import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { StatsView } from '@/features/today/StatsView';
import { t } from '@/lib/i18n';
import { space } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Your progress: slides in over Today like an iOS page; swipe back (or ‹ Today) to return. */
export default function ProgressScreen() {
  return (
    <Screen onBack={close} backLabel={t('Today')} title={t('Your progress')} subtitle={t('The last 7 days')} contentStyle={{ gap: space.md + 2 }}>
      <StatsView />
    </Screen>
  );
}
