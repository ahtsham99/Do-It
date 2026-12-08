import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { router } from 'expo-router';

import { Icon, Press, Text } from '@/components/ui';
import { cardShadow, radius, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

export function StreakPill({ streak, activeToday }: { streak: number; activeToday: boolean }) {
  const { c } = useTheme();
  const lit = activeToday && streak > 0;
  const flare = useFlare(streak, lit);
  return (
    <Press
      accessibilityLabel={t('{streak} day streak', { streak })}
      onPress={() => router.push('/streaks')}
      style={[styles.pill, { backgroundColor: c.surface, borderColor: c.border, ...cardShadow(c) }]}>
      <Animated.View
        style={{
          transform: [
            { translateY: flare.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
            { scale: flare.interpolate({ inputRange: [0, 1], outputRange: [1, 1.5] }) },
            { rotate: flare.interpolate({ inputRange: [0, 0.5, 1], outputRange: ['0deg', '-12deg', '8deg'] }) },
          ],
        }}>
        <Icon name={lit ? 'flame' : 'flame-outline'} size={20} color={c.flame} />
      </Animated.View>
      <Animated.View
        style={{
          transform: [{ translateY: flare.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }],
        }}>
        <Text variant="bodyStrong">{streak}</Text>
      </Animated.View>
    </Press>
  );
}

/**
 * 0 at rest. When the streak goes up or the flame lights for today, it flares up to 1
 * and settles back with a little flicker. Never on first show, only on a change.
 */
function useFlare(streak: number, lit: boolean) {
  const [v] = useState(() => new Animated.Value(0));
  const prev = useRef({ streak, lit });
  useEffect(() => {
    const was = prev.current;
    prev.current = { streak, lit };
    if (!(streak > was.streak || (lit && !was.lit))) return;
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.spring(v, { toValue: 0, useNativeDriver: true, friction: 3, tension: 140 }),
    ]).start();
  }, [streak, lit, v]);
  return v;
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
});
