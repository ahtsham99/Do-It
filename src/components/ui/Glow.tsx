import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useTheme } from '@/theme';

/**
 * The colour glow at the top of a screen, with a dotted texture that fades
 * out towards the bottom-left. Strong at night, faint by day.
 *
 * The whole thing sits under a vertical fade mask with an eased curve, so
 * it melts into the background with no visible edge where it ends.
 */
export function Glow({ height = 540 }: { height?: number }) {
  const { c } = useTheme();
  return (
    <View pointerEvents="none" style={[styles.wrap, { height }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="g" x1="0" y1="0" x2="0.25" y2="1">
            <Stop offset="0" stopColor={c.glow[0]} stopOpacity={c.glowOpacity} />
            <Stop offset="0.38" stopColor={c.glow[1]} stopOpacity={c.glowOpacity} />
            <Stop offset="0.72" stopColor={c.glow[2]} stopOpacity={c.glowOpacity} />
            <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
          </LinearGradient>
          <Pattern id="dots" width="7" height="7" patternUnits="userSpaceOnUse">
            <Circle cx="3.5" cy="3.5" r="1.1" fill={c.dots} />
          </Pattern>
          <RadialGradient id="fade" cx="0.85" cy="0.22" rx="0.8" ry="0.62">
            <Stop offset="0" stopColor="#fff" stopOpacity={1} />
            <Stop offset="1" stopColor="#fff" stopOpacity={0} />
          </RadialGradient>
          <Mask id="m">
            <Rect width="100%" height="100%" fill="url(#fade)" />
          </Mask>
          <LinearGradient id="out" x1="0" y1="0" x2="0" y2="1">
            {FADE_STOPS.map(([o, a]) => (
              <Stop key={o} offset={o} stopColor="#fff" stopOpacity={a} />
            ))}
          </LinearGradient>
          <Mask id="bottom">
            <Rect width="100%" height="100%" fill="url(#out)" />
          </Mask>
        </Defs>
        <G mask="url(#bottom)">
          <Rect width="100%" height="100%" fill="url(#g)" />
          <Rect width="100%" height="100%" fill="url(#dots)" opacity={c.dotsOpacity} mask="url(#m)" />
        </G>
      </Svg>
    </View>
  );
}

/**
 * Vertical fade: fully there for the top third, then easing out to nothing
 * along a smooth S-curve (smootherstep), which hides where it ends.
 */
const FADE_STOPS: [number, number][] = (() => {
  const from = 0.3;
  const steps = 14;
  const out: [number, number][] = [[0, 1]];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ease = t * t * t * (t * (t * 6 - 15) + 10);
    out.push([Number((from + (1 - from) * t).toFixed(3)), Number((1 - ease).toFixed(4))]);
  }
  return out;
})();

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0 },
});
