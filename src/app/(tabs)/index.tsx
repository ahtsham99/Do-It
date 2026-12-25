import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { PlannerView } from '@/features/today/PlannerView';
import { space } from '@/theme';
import { useWide } from '@/hooks/useWide';
import { sendQuick, useQuick } from '@/features/tabbar/quick';

const openProgress = () => router.push('/progress');

/**
 * The main page: the daily planner. Your progress opens as its own page over
 * it (app/progress), so iOS's swipe back brings you straight back here.
 */
export default function TodayScreen() {
  // Open foldable: let Today use the whole wide screen for its two columns.
  const wide = useWide();
  // Hold the Today tab: Today, Tomorrow (Your progress opens its own page).
  useQuick('today', (v) => {
    if (v === 'stats') return openProgress();
    sendQuick('planner', v);
  });

  return (
    <Screen automaticallyAdjustKeyboardInsets contentStyle={wide ? { gap: space.md + 2, maxWidth: 1100, paddingHorizontal: space.xl } : { gap: space.md + 2 }}>
      <PlannerView onStats={openProgress} />
    </Screen>
  );
}
