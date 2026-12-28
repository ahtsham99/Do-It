import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Press, Text } from '@/components/ui';
import { StreakPill } from '@/features/nudges/StreakPill';
import { useNudges } from '@/features/nudges/useNudges';
import { Avatar } from '@/features/profile/Avatar';
import { font, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';

import { textEms } from './titleSize';
import { useWaiting } from './tucked';

/** The small row at the very top of Today: the date in quiet letters, then its buttons, your streak and initials. */
export function BrandRow({
  date,
  short,
  actions,
}: {
  date: string;
  /** Shown instead while the bell is there too, if that leaves too little room for `date`. */
  short: string;
  actions?: ReactNode;
}) {
  const { c } = useTheme();
  const n = useNudges();
  const { fontScale } = useWindowDimensions();
  const [room, setRoom] = useState(Infinity);
  const fits = useWaiting() === 0 || textEms(date) * font.small.fontSize * fontScale <= room;
  return (
    <View style={[styles.top, { paddingTop: space.sm }]}>
      <View style={{ flex: 1, minWidth: 0 }} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
        <Text
          variant="small"
          color={c.textOnGlow}
          numberOfLines={1}
          style={{ fontWeight: '500' }}
          // TEST BUILD ONLY: crashes the app, to get to the Home Screen.
          onPress={() => setTimeout(() => { throw new Error('TEST BUILD ONLY: to the Home Screen'); }, 100)}>
          {fits ? date : short}
        </Text>
      </View>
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
