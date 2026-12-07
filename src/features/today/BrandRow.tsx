import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Press } from '@/components/ui';
import { StreakPill } from '@/features/nudges/StreakPill';
import { useNudges } from '@/features/nudges/useNudges';
import { Avatar } from '@/features/profile/Avatar';
import { space } from '@/theme';
import { t } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';

/** The small row at the very top of Today: a quiet label on the left, then your streak and initials. */
export function BrandRow({ left, actions }: { left: ReactNode; actions?: ReactNode }) {
  const n = useNudges();
  return (
    <View style={[styles.top, { paddingTop: space.sm }]}>
      <View style={{ flex: 1, minWidth: 0 }}>{left}</View>
      {actions}
      <StreakPill streak={n.streak} activeToday={n.activeToday} />
      <TourSpot id="today.me">
        <Press onPress={() => router.push('/settings')} accessibilityLabel={t('Settings and profile')}>
          <Avatar size={36} small />
        </Press>
      </TourSpot>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
});
