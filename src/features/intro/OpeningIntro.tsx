import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useColorScheme } from 'react-native';

import { tap } from '@/components/ui';
import { useStore } from '@/store/store';

import { LogoMark } from './LogoMark';
import { markIntroDone, whenWelcomeReady } from './welcomeReady';

/** Same size and colours as the native splash (app.json expo-splash-screen). */
const SPLASH_SIZE = 120;
const SPLASH_BG = { light: '#F7F5F0', dark: '#14120F' };
/** The first welcome slide's navy (its mountain print's ink), so the logo's page turns into it. */
const WELCOME_BG = '#0E183A';

/** Plays once per launch: a later redraw (e.g. a language change) skips it. */
let played = false;

/**
 * Opening moment, about two and a half seconds: the splash shows the icon's steps, the
 * orange sun rises behind them, the tick draws itself in the sun, the tile
 * pops, it holds on the finished logo, then everything fades and grows away to show the app underneath.
 *
 * On the very first open the page turns the welcome screen's navy while the logo
 * holds, waits for the mountain to be drawn, then dissolves more slowly into it.
 */
export function OpeningIntro() {
  const scheme = useColorScheme();
  const onboarded = useStore((s) => s.settings.onboarded);
  const [show, setShow] = useState(() => {
    // Opened from "New idea" or "New reminder" on a widget: go straight to typing.
    const quick = /[?&]quick=1(?:&|#|$)/.test(Linking.getLinkingURL() ?? '');
    const play = !played && !(onboarded && quick);
    played = true;
    return play;
  });
  // Decided once: finishing setup mustn't change an intro that's playing.
  const [welcome] = useState(!onboarded);
  const [rise] = useState(() => new Animated.Value(0));
  const [draw] = useState(() => new Animated.Value(0));
  const [scale] = useState(() => new Animated.Value(1));
  const [fade] = useState(() => new Animated.Value(1));
  const [navy] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!show) return markIntroDone();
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
              Animated.delay(welcome ? 700 : 150),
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
              welcome ? Animated.timing(navy, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }) : Animated.delay(700),
            ]);
        // …then everything grows and fades away into the app.
        const leave = reduce
          ? Animated.timing(fade, { toValue: 0, duration: 250, useNativeDriver: true })
          : welcome
            ? Animated.parallel([
                Animated.timing(scale, { toValue: 1.35, duration: 750, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }),
                Animated.timing(fade, { toValue: 0, duration: 750, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
              ])
            : Animated.parallel([
                Animated.timing(scale, { toValue: 1.7, duration: 450, easing: Easing.in(Easing.cubic), useNativeDriver: true }),
                Animated.timing(fade, { toValue: 0, duration: 450, easing: Easing.in(Easing.quad), useNativeDriver: true }),
              ]);
        anim = steps;
        // A light tap lands as the tick finishes.
        if (!reduce) setTimeout(() => live && tap('light'), 1050);
        steps.start(async () => {
          if (welcome) await whenWelcomeReady();
          if (!live) return;
          anim = leave;
          leave.start(() => live && setShow(false));
        });
      });
    return () => {
      live = false;
      anim?.stop();
    };
  }, [show, welcome, rise, draw, scale, fade, navy]);

  if (!show) return null;
  return (
    <Animated.View
      // Nothing under the first-open logo can be pressed before it can be seen.
      pointerEvents={welcome ? 'auto' : 'none'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[StyleSheet.absoluteFill, styles.wrap, { backgroundColor: scheme === 'dark' ? SPLASH_BG.dark : SPLASH_BG.light, opacity: fade }]}>
      {welcome ? <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: WELCOME_BG, opacity: navy }]} /> : null}
      <Animated.View style={{ transform: [{ scale }] }}>
        <LogoMark size={SPLASH_SIZE} rise={rise} draw={draw} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', zIndex: 1000, elevation: 1000 },
});
