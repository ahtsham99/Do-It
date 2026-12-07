import { useContext, useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';

import { ScreenScroll } from '@/components/ui/Screen';
import { hexAlpha, radius, useTheme } from '@/theme';

import { clearSpotlight, isSpotlit, SPOTLIGHT_MS, useSpotlight, type SpotlightTarget } from './spotlight';

/**
 * Wraps a plan or reminder row. When a tapped notification points at it, the
 * page scrolls to it and a soft accent glow pulses around it for a few
 * seconds, then fades away.
 */
export function Spotlight({ target, children, inset = -4, rounded = radius.md }: { target: SpotlightTarget; children: ReactNode; inset?: number; rounded?: number }) {
  const { c } = useTheme();
  const s = useSpotlight();
  const lit = isSpotlit(s, target);
  const seq = lit ? s!.seq : null;
  const box = useRef<ComponentRef<typeof View>>(null);
  const scroll = useContext(ScreenScroll);
  const [glow] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (seq == null) return;
    // Let the page lay out (it may have just switched day, tab or list) before scrolling.
    const reveal = setTimeout(() => scroll?.reveal(box.current), 350);
    const pulse = Animated.sequence([
      Animated.delay(250),
      Animated.timing(glow, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0.45, duration: 420, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0.45, duration: 420, useNativeDriver: true }),
      Animated.timing(glow, { toValue: 1, duration: 420, useNativeDriver: true }),
      Animated.delay(SPOTLIGHT_MS - 2190),
      Animated.timing(glow, { toValue: 0, duration: 600, useNativeDriver: true }),
    ]);
    pulse.start(({ finished }) => finished && clearSpotlight(seq));
    return () => {
      clearTimeout(reveal);
      pulse.stop();
      glow.setValue(0);
    };
  }, [seq, glow, scroll]);

  const frame: ViewStyle = { top: inset, bottom: inset, left: inset, right: inset, borderRadius: rounded, borderColor: c.accent, backgroundColor: hexAlpha(c.accent, 0.14) };
  return (
    <View ref={box} collapsable={false}>
      {children}
      {seq != null && <Animated.View pointerEvents="none" style={[styles.frame, frame, { opacity: glow }]} />}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', borderWidth: 2 },
});
