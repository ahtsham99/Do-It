import * as Linking from 'expo-linking';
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
 * Opening moment, about two and a half seconds: the splash shows the icon's steps, the
 * orange sun rises behind them, the tick draws itself in the sun, the tile
 * pops, it holds on the finished logo, then everything fades and grows away to show the app underneath.
 */
export function OpeningIntro() {
  const scheme = useColorScheme();
  // First launch has no intro: the "You're all set" burst comes after setup instead.
  const onboarded = useStore((s) => s.settings.onboarded);
  const [show, setShow] = useState(() => {
    // Opened from "New idea" or "New reminder" on a widget: go straight to typing.
    const quick = /[?&]quick=1(?:&|#|$)/.test(Linking.getLinkingURL() ?? '');
    const first = !played && onboarded && !quick;
    played = true;
    return first;
  });
  const [rise] = useState(() => new Animated.Value(0));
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
              Animated.parallel([
                Animated.timing(rise, { toValue: 1, duration: 0, useNativeDriver: false }),
                Animated.timing(draw, { toValue: 1, duration: 0, useNativeDriver: false }),
              ]),
              Animated.timing(fade, { toValue: 0, duration: 250, delay: 150, useNativeDriver: true }),
            ])
          : Animated.sequence([
              // The sun comes up from behind the steps…
              Animated.timing(rise, { toValue: 1, duration: 630, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
              // …the tick draws itself in it and the tile pops…
              Animated.parallel([
                Animated.timing(draw, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
                Animated.timing(scale, { toValue: 1.06, duration: 420, easing: Easing.out(Easing.back(3)), useNativeDriver: true }),
              ]),
              // …it holds on the finished logo for a moment…
              Animated.delay(700),
              // …then everything grows and fades away into the app.
              Animated.parallel([
                Animated.timing(scale, { toValue: 1.7, duration: 450, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
                Animated.timing(fade, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ]),
            ]);
        anim = steps;
        // A light tap lands as the tick finishes.
        if (!reduce) setTimeout(() => live && tap('light'), 1050);
        steps.start(() => live && setShow(false));
      });
    return () => {
      live = false;
      anim?.stop();
    };
  }, [show, rise, draw, scale, fade]);

  if (!show) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: scheme === 'dark' ? SPLASH_BG.dark : SPLASH_BG.light, opacity: fade }]}>
      <Animated.View style={{ transform: [{ scale }] }}>
        <LogoMark size={SPLASH_SIZE} rise={rise} draw={draw} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
});
