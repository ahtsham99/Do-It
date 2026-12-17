import { router } from 'expo-router';

import { Screen } from '@/components/ui';
import { PlannerView } from '@/features/today/PlannerView';
import { space } from '@/theme';
import { sendQuick, useQuick } from '@/features/tabbar/quick';

const openProgress = () => router.push('/progress');

/**
 * The main page: the daily planner. Your progress opens as its own page over
 * it (app/progress), so iOS's swipe back brings you straight back here.
 */
export default function TodayScreen() {
  // Hold the Today tab: Today, Tomorrow (Your progress opens its own page).
  useQuick('today', (v) => {
    if (v === 'stats') return openProgress();
    sendQuick('planner', v);
  });

  return (
    <Screen contentStyle={{ gap: space.md + 2 }}>
      <PlannerView onStats={openProgress} />
    </Screen>
  );
}
