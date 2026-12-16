import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Press } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';

const EASE = { duration: 260, easing: Easing.out(Easing.cubic) };

/**
 * The week calendar on Today, with a small handle under it: tap the handle to
 * fold the week away for a cleaner page, tap it again to bring it back.
 */
export function FoldableWeek({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  const { c } = useTheme();
  const [h, setH] = useState(0);
  const box = useAnimatedStyle(() => ({
    // Until it's measured, let it take its natural height.
    height: h ? withTiming(open ? h : 0, EASE) : open ? undefined : 0,
    opacity: withTiming(open ? 1 : 0, EASE),
    transform: [{ translateY: withTiming(open ? 0 : -10, EASE) }],
  }));
  return (
    <View>
      <Animated.View style={[styles.clip, box]}>
        <View
          onLayout={(e) => {
            const next = Math.round(e.nativeEvent.layout.height);
            if (next && next !== h) setH(next);
          }}>
          {children}
        </View>
      </Animated.View>
      <Press haptic onPress={onToggle} hitSlop={{ top: 10, bottom: 10, left: 40, right: 40 }} accessibilityRole="button" accessibilityLabel={open ? t('Hide week') : t('Show week')} style={styles.handleTap}>
        <View style={[styles.handle, { backgroundColor: c.border, width: open ? 36 : 52 }]} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  handleTap: { alignSelf: 'center', paddingVertical: 6, paddingHorizontal: 16 },
  handle: { height: 5, borderRadius: 3 },
});
