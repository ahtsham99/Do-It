import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Empty, Press, Section, Text } from '@/components/ui';
import { CountdownCard } from '@/features/countdowns/CountdownCard';
import { groupCountdowns, isUpcoming } from '@/features/countdowns/logic';
import { todayKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { useCountdowns } from '@/store/hooks';
import { space } from '@/theme';

/** Upcoming countdowns by category, shown under Reminders → Countdowns. */
export function CountdownsBody({ onAdd }: { onAdd: () => void }) {
  const items = useCountdowns();
  const today = todayKey();
  const past = items.filter((x) => !isUpcoming(x, today)).length;
  const groups = useMemo(() => groupCountdowns(items.filter((x) => isUpcoming(x, today)), today), [items, today]);
  if (!items.length)
    return <Empty icon="hourglass-outline" title={t('Nothing to count down to')} body={t('Add exams, appointments, trips and birthdays, and watch the days drop.')} action={t('Add a countdown')} onAction={onAdd} />;
  return (
    <>
      {groups.map((g) => (
        <Section key={g.category} title={g.category}>
          <View style={{ gap: 6 }}>
            {g.items.map((x) => (
              <CountdownCard key={x.id} item={x} />
            ))}
          </View>
        </Section>
      ))}
      {past > 0 && (
        <Press onPress={() => router.push({ pathname: '/countdowns', params: { when: 'past' } })} hitSlop={8} style={{ alignSelf: 'center', paddingVertical: space.sm }}>
          <Text variant="small" tone="muted">
            {t('Past countdowns')} · {past} ›
          </Text>
        </Press>
      )}
    </>
  );
}
