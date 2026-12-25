import { useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, Pressable, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect as SvgRect } from 'react-native-svg';

import { screenLeft } from '@/lib/i18n';
import { useTheme } from '@/theme';

import { getSpotHole, hideSpotHole, SPOTLIGHT_MS, subscribeSpotHole, type SpotHole } from './spotlight';

const FADE_IN = 220;
const FADE_OUT = 450;

/** A rounded rectangle, for the hole in the dim layer. */
function roundRect({ x, y, w, h }: SpotHole, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/**
 * The "here it is" moment after tapping a notification: like the app tour,
 * the screen dims around the plan or reminder and it gets a green outline,
 * but lighter, with no card, and it fades by itself after a few seconds.
 * A tap on the dim area lifts it early; the row itself stays usable.
 */
export function SpotlightHost() {
  const live = useSyncExternalStore(subscribeSpotHole, getSpotHole, getSpotHole);
  const { c, dark } = useTheme();
  const { width, height } = useWindowDimensions();
  const [shown, setShown] = useState<SpotHole | null>(null);
  const [fade] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  // Stays drawn while it fades out.
  if (live && live !== shown) setShown(live);

  useEffect(() => {
    if (!live) {
      Animated.timing(fade, { toValue: 0, duration: FADE_OUT, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(({ finished }) => finished && setShown(null));
      return;
    }
    fade.setValue(0);
    ring.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: FADE_IN, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    // The outline breathes once so the eye finds it, then settles.
    Animated.sequence([
      Animated.delay(FADE_IN),
      Animated.timing(ring, { toValue: 1, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(ring, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]).start();
    const done = setTimeout(() => hideSpotHole(), SPOTLIGHT_MS);
    return () => clearTimeout(done);
  }, [live, fade, ring]);

  if (!shown) return null;
  const h = shown;
  const r = Math.max(0, Math.min(h.r, h.h / 2));
  const dim = dark ? 'rgba(0,0,0,0.62)' : 'rgba(12,14,20,0.52)';
  const halo = ring.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] });
  // Taps around the row lift the dim; the row itself is left open to tap or swipe.
  const around = [
    { ...screenLeft(0), top: 0, width, height: Math.max(0, h.y) },
    { ...screenLeft(0), top: h.y + h.h, width, height: Math.max(0, height - h.y - h.h) },
    { ...screenLeft(0), top: h.y, width: Math.max(0, h.x), height: h.h },
    { ...screenLeft(h.x + h.w), top: h.y, width: Math.max(0, width - h.x - h.w), height: h.h },
  ];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 999, elevation: 999 }]} pointerEvents={live ? 'box-none' : 'none'}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={`M0 0H${width}V${height}H0Z ${roundRect(h, r)}`} fill={dim} fillRule="evenodd" />
        <SvgRect x={h.x - 1} y={h.y - 1} width={h.w + 2} height={h.h + 2} rx={r + 1} fill="none" stroke={c.accent} strokeWidth={2.5} />
      </Svg>
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', ...screenLeft(h.x - 4), top: h.y - 4, width: h.w + 8, height: h.h + 8, borderRadius: r + 4, borderWidth: 4, borderColor: c.accent, opacity: halo }}
      />
      {around.map((s, i) => (
        <Pressable key={i} style={[styles.hit, s]} onPress={() => hideSpotHole()} accessible={false} />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hit: { position: 'absolute' },
});
