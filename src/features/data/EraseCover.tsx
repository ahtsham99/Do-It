import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';

import { WELCOME_BG } from '@/features/intro/welcomeReady';

import { eraseCoverArrived, useEraseCover } from './erase';

const IN_MS = 220;
const OUT_MS = 480;

/** The page over the whole app while "Erase everything" works (see eraseEverything). Nothing can be pressed through it. */
export function EraseCover() {
  const cover = useEraseCover();
  return cover && <Cover lifting={cover === 'out'} />;
}

function Cover({ lifting }: { lifting: boolean }) {
  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const anim = Animated.timing(opacity, {
      toValue: lifting ? 0 : 1,
      duration: lifting ? OUT_MS : IN_MS,
      easing: lifting ? Easing.inOut(Easing.quad) : Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => finished && eraseCoverArrived());
    return () => anim.stop();
  }, [lifting, opacity]);
  return <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[StyleSheet.absoluteFill, styles.cover, { opacity }]} />;
}

const styles = StyleSheet.create({
  // Over the app tour (1001) and everything under it.
  cover: { backgroundColor: WELCOME_BG, zIndex: 1002, elevation: 1002 },
});
