import { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { router } from 'expo-router';

import { Press, Text } from '@/components/ui';
import { ScreenGlass, liquidGlass } from '@/components/ui/Glass';
import { cardShadow, radius, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

import { StreakFlame, landStyle, useStreakFlare } from './StreakFlame';

export function StreakPill({ streak, activeToday }: { streak: number; activeToday: boolean }) {
  const { c } = useTheme();
  const lit = activeToday && streak > 0;
  const { flare, embers, land, play } = useStreakFlare();

  // Flare when the streak goes up or the flame lights for today. Never on first show.
  const prev = useRef({ streak, lit });
  useEffect(() => {
    const was = prev.current;
    prev.current = { streak, lit };
    if (streak > was.streak || (lit && !was.lit)) play({ withDay: streak > was.streak });
  }, [streak, lit, play]);

  return (
    <Press
      accessibilityLabel={t('{streak} day streak', { streak })}
      fade={!liquidGlass}
      onPress={() => {
        // Flare first, then open the streak page while it settles.
        play({ withDay: false });
        setTimeout(() => router.push('/streaks'), 140);
      }}
      style={[styles.pill, liquidGlass ? styles.glass : { backgroundColor: c.surface, borderColor: c.border, ...cardShadow(c) }]}>
      {/* iOS 26+: clear Liquid Glass over the colour glow. */}
      {liquidGlass && <ScreenGlass radius={radius.pill} clear interactive fallbackColor={c.surface} />}
      <StreakFlame size={20} color={c.flame} lit={lit} flare={flare} embers={embers} idle />
      <Animated.View style={landStyle(land, 10)}>
        <Text variant="bodyStrong">{streak}</Text>
      </Animated.View>
    </Press>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  glass: { borderColor: 'transparent' },
});
