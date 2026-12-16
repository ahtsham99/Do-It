import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Icon, Press } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';

const EASE = { duration: 280, easing: Easing.out(Easing.cubic) };

/**
 * The week calendar on Today, with a small arrow under it: tap the arrow to
 * fold the week away for a cleaner page, tap it again to bring it back.
 */
export function FoldableWeek({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  const { c } = useTheme();
  // 1 = week showing, 0 = folded away. Driven only from `open`, so every tap animates the same way.
  const shown = useSharedValue(open ? 1 : 0);
  // The week's natural height, measured once it has laid out (0 = not measured yet).
  const full = useSharedValue(0);

  useEffect(() => {
    shown.set(withTiming(open ? 1 : 0, EASE));
  }, [open, shown]);

  const box = useAnimatedStyle(() => {
    const p = shown.get();
    const h = full.get();
    return {
      // Always a number: an animated `undefined` doesn't clear an earlier height on iOS.
      height: h * p,
      opacity: interpolate(p, [0, 0.6, 1], [0, 0.4, 1], 'clamp'),
      transform: [{ translateY: (1 - p) * -10 }],
    };
  });
  const arrow = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - shown.get()) * 180}deg` }] }));

  return (
    <View>
      <Animated.View style={[styles.clip, box]} pointerEvents={open ? 'auto' : 'none'}>
        <View
          style={styles.inner}
          onLayout={(e) => {
            const next = Math.round(e.nativeEvent.layout.height);
            if (next > 0) full.set(next);
          }}>
          {children}
        </View>
      </Animated.View>
      <Press
        haptic
        onPress={onToggle}
        hitSlop={{ top: 10, bottom: 10, left: 40, right: 40 }}
        accessibilityRole="button"
        accessibilityLabel={open ? t('Hide week') : t('Show week')}
        accessibilityState={{ expanded: open }}
        style={styles.handleTap}>
        <Animated.View style={arrow}>
          <Icon name="chevron-up" size={18} color={c.textFaint} />
        </Animated.View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  // Positioned on its own, so it keeps its natural height (and gets measured) even when the
  // week starts folded and the box around it is 0 tall.
  inner: { position: 'absolute', top: 0, left: 0, right: 0 },
  handleTap: { alignSelf: 'center', paddingVertical: 2, paddingHorizontal: 16, zIndex: 1 },
});
