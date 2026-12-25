import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Empty, Press, Section, Text } from '@/components/ui';
import { CountdownCard } from '@/features/countdowns/CountdownCard';
import { groupCountdowns, isUpcoming, type CountdownGroup } from '@/features/countdowns/logic';
import { todayKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { useCountdowns } from '@/store/hooks';
import { space } from '@/theme';

/**
 * Countdowns under their category. When every category holds just one, a heading
 * per card would only make the list longer, so it's one list with the category on the card.
 */
export function CountdownGroups({ groups, headings = true }: { groups: CountdownGroup[]; headings?: boolean }) {
  if (headings && groups.every((g) => g.items.length === 1))
    return (
      <View style={{ gap: 6 }}>
        {groups.map((g) => (
          <CountdownCard key={g.items[0].id} item={g.items[0]} category />
        ))}
      </View>
    );
  return groups.map((g) => (
    <Section key={g.category} title={headings ? g.category : undefined}>
      <View style={{ gap: 6 }}>
        {g.items.map((x) => (
          <CountdownCard key={x.id} item={x} />
        ))}
      </View>
    </Section>
  ));
}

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
      <CountdownGroups groups={groups} />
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
