import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useColorScheme } from 'react-native';

import { tap } from '@/components/ui';
import { useStore } from '@/store/store';

import { LogoMark } from './LogoMark';

/** Same size and colours as the native splash (app.json expo-splash-screen). */
const SPLASH_SIZE = 120;
const SPLASH_BG = { light: '#F7F5F0', dark: '#14120F' };

/** Plays once per launch: a later redraw (e.g. a language change) skips it. */
let played = false;

/**
 * Opening moment, under a second: the splash's orange circle gives a small
 * squeeze, the tick draws itself, the mark pops, then everything fades and
 * grows away to show the app underneath.
 */
export function OpeningIntro() {
  const scheme = useColorScheme();
  // First launch has no intro: the "You're all set" burst comes after setup instead.
  const onboarded = useStore((s) => s.settings.onboarded);
  const [show, setShow] = useState(() => {
    const first = !played && onboarded;
    played = true;
    return first;
  });
  const [draw] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  const [fade] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!show) return;
    let anim: Animated.CompositeAnimation | null = null;
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!live) return;
        const steps = reduce
          ? // Reduce Motion: finished mark, then a plain fade.
            Animated.sequence([
              Animated.timing(draw, { toValue: 1, duration: 0, useNativeDriver: false }),
              Animated.timing(fade, { toValue: 0, duration: 250, delay: 150, useNativeDriver: true }),
            ])
          : Animated.sequence([
              Animated.timing(scale, { toValue: 0.9, duration: 110, easing: Easing.out(Easing.quad), useNativeDriver: true }),
              Animated.parallel([
                Animated.timing(draw, { toValue: 1, duration: 340, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
                Animated.timing(scale, { toValue: 1.06, duration: 340, easing: Easing.out(Easing.back(3)), useNativeDriver: true }),
              ]),
              Animated.parallel([
                Animated.timing(scale, { toValue: 1.7, duration: 300, delay: 80, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
                Animated.timing(fade, { toValue: 0, duration: 300, delay: 80, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ]),
            ]);
        anim = steps;
        // A light tap lands as the tick finishes.
        if (!reduce) setTimeout(() => live && tap('light'), 430);
        steps.start(() => live && setShow(false));
      });
    return () => {
      live = false;
      anim?.stop();
    };
  }, [show, draw, scale, fade]);

  if (!show) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: scheme === 'dark' ? SPLASH_BG.dark : SPLASH_BG.light, opacity: fade }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <LogoMark size={SPLASH_SIZE} draw={draw} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
});
