import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme';

const W = 30;
const H = 13;
const PAD = 2;

/**
 * The day's progress as a little battery: it fills as things get done, and gives
 * a small pulse when it's full. Decorative; the count beside it says the numbers.
 */
export function ChargeBar({ done, total }: { done: number; total: number }) {
  const { c, dark } = useTheme();
  const share = total > 0 ? Math.min(1, done / total) : 0;
  const full = total > 0 && done >= total;
  const [fill] = useState(() => new Animated.Value(share));
  const [pulse] = useState(() => new Animated.Value(0));
  const wasFull = useRef(full);
  useEffect(() => {
    Animated.timing(fill, { toValue: share, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [share, fill]);
  useEffect(() => {
    const before = wasFull.current;
    wasFull.current = full;
    if (!full || before) return;
    pulse.setValue(0);
    Animated.sequence([
      Animated.delay(300),
      Animated.timing(pulse, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 0, friction: 4, tension: 120, useNativeDriver: true }),
    ]).start();
  }, [full, pulse]);
  // At night it sits on the glow, which is the app colour itself, so it's white like the count above it.
  const color = dark ? c.textOnGlow : full ? c.success : c.accent;
  return (
    <Animated.View
      aria-hidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }] }]}>
      <View style={[styles.body, { borderColor: color }]}>
        <Animated.View
          style={[
            styles.fill,
            {
              backgroundColor: color,
              width: fill.interpolate({ inputRange: [0, 1], outputRange: [0, W - PAD * 2 - 3] }),
            },
          ]}
        />
      </View>
      <View style={[styles.tip, { backgroundColor: color }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  body: { width: W - 3, height: H, borderRadius: 4, borderWidth: 1.5, padding: PAD - 1, justifyContent: 'center' },
  fill: { height: '100%', borderRadius: 2 },
  tip: { width: 2.5, height: 5, borderTopRightRadius: 1.5, borderBottomRightRadius: 1.5, marginLeft: 1 },
});
