import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Card, Label, Screen, Text } from '@/components/ui';
import { MILESTONE_COUNT, milestonesByGroup } from '@/features/profile/milestones';
import { MilestoneIcon } from '@/features/profile/MilestoneIcon';
import { useMilestoneTotals } from '@/features/profile/useMilestoneTotals';
import { t } from '@/lib/i18n';
import { space, useTheme } from '@/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

/** All milestones, in groups: what you've earned and how close the rest are. */
export default function MilestonesScreen() {
  const { c } = useTheme();
  const totals = useMilestoneTotals();
  const groups = useMemo(() => milestonesByGroup(totals), [totals]);
  const earned = groups.reduce((n, g) => n + g.items.filter((m) => m.done).length, 0);

  return (
    <Screen
      onBack={close}
      backLabel={t('Profile')}
      title={t('Milestones')}
      subtitle={t('{earned} of {n} earned. Small wins, every day.', { earned, n: MILESTONE_COUNT })}
      contentStyle={{ gap: space.xl, paddingBottom: space.xxl * 2 }}>
      {groups.map((g) => (
        <View key={g.id} style={{ gap: space.sm }}>
          <Label>{`${t(g.label)} · ${g.items.filter((m) => m.done).length}/${g.items.length}`}</Label>
          <Card style={styles.grid}>
            {g.items.map((m) => (
              <View key={m.id} style={styles.item} accessibilityLabel={`${t(m.label)}${m.done ? t(', earned') : t(', not yet')}`}>
                <View style={[styles.icon, { backgroundColor: m.done ? m.tint : c.surfaceAlt, opacity: m.done ? 1 : 0.55 }]}>
                  <MilestoneIcon icon={m.icon} size={60} radius={20} dim={!m.done} />
                    {m.special && m.done && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.goldRing]} />}
                </View>
                {!m.done && (
                  <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
                    <View style={{ width: `${Math.max(6, m.progress * 100)}%`, height: '100%', borderRadius: 2, backgroundColor: c.accent }} />
                  </View>
                )}
                <Text variant="small" tone={m.done ? 'default' : 'muted'} numberOfLines={2} style={{ fontSize: 11, textAlign: 'center' }}>
                  {t(m.label)}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.lg, paddingHorizontal: space.sm },
  item: { width: '33.33%', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  icon: { width: 60, height: 60, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  track: { width: 44, height: 4, borderRadius: 2, overflow: 'hidden' },
  /** The year-long streak, once earned. */
  goldRing: { borderRadius: 20, borderWidth: 2.5, borderColor: '#D9A441' },
});
