import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

import { EdgeSwipeBack, Icon, Press, Screen, Text } from '@/components/ui';
import { BrandRow } from '@/features/today/BrandRow';
import { PlannerView } from '@/features/today/PlannerView';
import { StatsView } from '@/features/today/StatsView';
import { recall, remember } from '@/lib/uiMemory';
import { space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';
import { subscribeTour, tourStep } from '@/features/tour/tour';
import { getSpotlight, subscribeSpotlight } from '@/features/spotlight/spotlight';
import { sendQuick, useQuick } from '@/features/tabbar/quick';

type MainMode = 'plan' | 'stats';

/** The main page: the daily planner. Tapping its big "done" number opens your progress. */
export default function TodayScreen() {
  const { c } = useTheme();
  const [mode, setModeState] = useState<MainMode>(() => (recall<MainMode>('main.mode', 'plan') === 'stats' ? 'stats' : 'plan'));
  const setMode = (m: MainMode) => {
    remember('main.mode', m);
    setModeState(m);
  };
  // Tapping the Today tab (even while on it) always brings you back to the plan.
  const navigation = useNavigation();
  useEffect(() => {
    const unsubscribe = (navigation as unknown as { addListener: (e: string, cb: () => void) => () => void }).addListener('tabPress', () => setMode('plan'));
    return unsubscribe;
  }, [navigation]);
  // Hold the Today tab: Today, Tomorrow or Your progress.
  useQuick('today', (v) => {
    if (v === 'stats') return setMode('stats');
    setMode('plan');
    sendQuick('planner', v);
  });
  // A tapped notification points at a plan, so show the plan.
  useEffect(() => {
    const go = () => {
      const k = getSpotlight()?.kind;
      if (k === 'task' || k === 'day') setModeState('plan');
    };
    go();
    return subscribeSpotlight(go);
  }, []);
  // The app tour points at the plan, so show it.
  useEffect(
    () =>
      subscribeTour(() => {
        if (tourStep() < 0) return;
        remember('main.mode', 'plan');
        setModeState('plan');
      }),
    [],
  );

  return (
    // In stats, swipe in from the edge to go back to the day, like the Today button.
    <EdgeSwipeBack enabled={mode === 'stats'} onBack={() => setMode('plan')}>
      <Screen contentStyle={{ gap: space.md + 2 }}>
        {mode === 'stats' ? (
          <>
            <BrandRow
              left={
                <Press onPress={() => setMode('plan')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Back to today')} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start' }}>
                  <Icon name="chevron-back" size={20} color={c.accent} />
                  <Text color={c.accent} style={{ fontWeight: '600' }}>
                    {t('Today')}
                  </Text>
                </Press>
              }
            />
            <StatsView />
          </>
        ) : (
          <PlannerView onStats={() => setMode('stats')} />
        )}
      </Screen>
    </EdgeSwipeBack>
  );
}
