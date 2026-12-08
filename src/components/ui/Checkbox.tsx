import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { useTheme } from '@/theme';

import { Icon } from './Icon';
import { Press, tap } from './Pressable';

export function Checkbox({
  checked,
  onToggle,
  color,
  size = 26,
  label,
  ring,
}: {
  checked: boolean;
  onToggle: () => void;
  color?: string;
  size?: number;
  label?: string;
  /** Outline colour while unticked (defaults to the border colour). */
  ring?: string;
}) {
  const { c } = useTheme();
  const tint = color ?? c.accent;
  // Only pop when ticked here, not for items that were already done when the list showed.
  const [tapped, setTapped] = useState(false);
  return (
    <Press
      haptic={false}
      onPress={() => {
        tap(checked ? 'light' : 'success');
        setTapped(true);
        onToggle();
      }}
      hitSlop={10}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: checked ? tint : (ring ?? c.border),
          backgroundColor: checked ? tint : 'transparent',
        },
      ]}>
      {checked && <PopTick size={size * 0.65} pop={tapped} />}
    </Press>
  );
}

/** The tick springs in with a small overshoot when it appears. */
function PopTick({ size, pop }: { size: number; pop: boolean }) {
  const [v] = useState(() => new Animated.Value(pop ? 0 : 1));
  useEffect(() => {
    if (pop) Animated.spring(v, { toValue: 1, useNativeDriver: true, friction: 4, tension: 160 }).start();
    // Run once, when the tick appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }, { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '0deg'] }) }] }}>
      <Icon name="checkmark" size={size} color="#fff" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
