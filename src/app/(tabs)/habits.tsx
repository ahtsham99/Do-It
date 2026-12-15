import { router } from 'expo-router';
import { useState } from 'react';

import { Empty, Fab, ReorderList, Screen, Section, Text } from '@/components/ui';
import { ConsistencyCard } from '@/features/habits/ConsistencyCard';
import { HabitCard } from '@/features/habits/HabitCard';
import { addItem } from '@/features/tabbar/tabMenus';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { todayKey } from '@/lib/dates';
import { reorderHabits } from '@/store/actions/habits';
import { useHabits } from '@/store/hooks';
import { FAB_CLEARANCE, TAB_BAR_SPACE, space } from '@/theme';
import { t } from '@/lib/i18n';

/** Habits. (Goals have their own tab.) */
export default function HabitsScreen() {
  // The list stops scrolling while an item is lifted to be moved.
  const [dragging, setDragging] = useState(false);
  const habits = useHabits();
  const today = todayKey();
  const daily = habits.filter((h) => h.frequency === 'daily');
  const weekly = habits.filter((h) => h.frequency === 'weekly');
  const doneToday = habits.filter((h) => h.history.includes(today)).length;
  // The app tour points at the top habit on screen (Daily comes before Weekly, so not always habits[0]).
  const tourId = (daily[0] ?? weekly[0])?.id;
  const tabBottom = useTabBarBottom();

  return (
    <>
      <Screen
        scrollEnabled={!dragging}
        title={t('Habits')}
        subtitle={habits.length ? t('{doneToday} of {n} ticked today', { doneToday, n: habits.length }) : t('Small things, every day')}
        contentStyle={{ paddingBottom: TAB_BAR_SPACE + tabBottom + FAB_CLEARANCE }}>
        {habits.length === 0 ? (
          <Empty icon="flame-outline" title={t('No habits yet')} body={t('Start with one small thing you can do on any day.')} action={t('Add a habit')} onAction={() => router.push('/habit')} />
        ) : (
          <>
            <ConsistencyCard habits={habits} />
            {daily.length > 0 && (
              <Section title={weekly.length > 0 ? t('Daily') : undefined}>
                <ReorderList items={daily} gap={space.sm} onReorder={reorderHabits} onDragging={setDragging} renderItem={(h) => <HabitCard habit={h} tour={h.id === tourId} />} />
              </Section>
            )}
            {weekly.length > 0 && (
              <Section title={t('Weekly')}>
                <ReorderList items={weekly} gap={space.sm} onReorder={reorderHabits} onDragging={setDragging} renderItem={(h) => <HabitCard habit={h} tour={h.id === tourId} />} />
              </Section>
            )}
            <Text variant="small" tone="faint" style={{ textAlign: 'center' }}>
              {t('Press and hold to move')}
            </Text>
          </>
        )}
      </Screen>
      <Fab tour="habits.add" label={t('Add habit')} onPress={() => router.push('/habit')} menu={() => [addItem('habit', t('New habit'), 'add', () => router.push('/habit')), addItem('ideas', t('Ideas to start from'), 'bulb-outline', () => router.push('/suggestions'))]} />
    </>
  );
}
