import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { gaussianStops, glowLayers } from './softGlow';

/** Flame shapes on a 100 × 130 grid: outer body, middle tongue and the hot core. */
const OUTER = 'M50 2C55 20 66 30 76 44C88 60 94 74 91 92C88 114 70 128 50 128C29 128 11 114 9 93C7 76 15 61 25 51C26 62 31 70 39 73C33 54 38 26 50 2Z';
const MIDDLE = 'M53 42C58 58 74 70 74 92C74 110 63 121 50 121C36 121 26 111 26 97C26 86 32 78 38 72C40 81 45 86 51 87C47 73 47 57 53 42Z';
const CORE = 'M51 76C55 86 64 92 64 104C64 113 58 119 50 119C42 119 36 113 36 105C36 98 40 93 44 89C45 95 48 98 51 98C50 91 49 83 51 76Z';

export const EMBER = '#FF8A2A';

/** The flame itself in full colour, with three layers so the tongues can flicker apart. */
export function FlameArt({ size, flick }: { size: number; flick?: SharedValue<number> }) {
  const h = size * 1.3;
  return (
    <View style={{ width: size, height: h }}>
      <FlameLayer d={OUTER} size={size} id="o" colors={['#FF3B1F', '#FF7A1A', '#FFB347']} flick={flick} amp={1} />
      <FlameLayer d={MIDDLE} size={size} id="m" colors={['#FF8A2A', '#FFB347', '#FFE08A']} flick={flick} amp={-1.4} />
      <FlameLayer d={CORE} size={size} id="c" colors={['#FFD36B', '#FFF1C2', '#FFFFFF']} flick={flick} amp={1.8} />
    </View>
  );
}

function FlameLayer({ d, size, id, colors, flick, amp }: { d: string; size: number; id: string; colors: string[]; flick?: SharedValue<number>; amp: number }) {
  const h = size * 1.3;
  // Each layer leans and stretches a different way, from its base, so the fire looks alive.
  const style = useAnimatedStyle(() => {
    const f = flick ? flick.value : 0;
    return {
      transform: [
        { translateY: h / 2 },
        { skewX: `${f * 4 * amp}deg` },
        { scaleY: 1 + Math.abs(f) * 0.08 * Math.abs(amp) },
        { scaleX: 1 - Math.abs(f) * 0.04 },
        { translateY: -h / 2 },
      ],
    };
  });
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width={size} height={h} viewBox="0 0 100 130">
        <Defs>
          <LinearGradient id={`fl-${id}`} x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor={colors[2]} />
            <Stop offset="0.45" stopColor={colors[1]} />
            <Stop offset="1" stopColor={colors[0]} />
          </LinearGradient>
        </Defs>
        <Path d={d} fill={`url(#fl-${id})`} />
      </Svg>
    </Animated.View>
  );
}

/** The flame before it's lit: a cold, dark shape with a faint ember outline. */
function ColdFlame({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.3} viewBox="0 0 100 130">
      <Path d={OUTER} fill="#1E2853" stroke={EMBER} strokeOpacity={0.45} strokeWidth={2.5} strokeDasharray="5 6" />
      <Path d={CORE} fill="#2A3566" />
    </Svg>
  );
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * "Hold the flame to promise." `hold` goes 0 → 1 while the finger is down: the
 * ring fills and the fire rises up through the cold flame from the bottom.
 * `lit` goes 0 → 1 once the promise is made: the flame flares, flickers and
 * throws embers.
 */
export function PromiseFlame({
  size,
  hold,
  lit,
  reduce,
  invite = false,
}: {
  size: number;
  hold: SharedValue<number>;
  lit: SharedValue<number>;
  reduce: boolean;
  invite?: boolean;
}) {
  const h = size * 1.3;
  const box = size * 2.1;
  const ringR = box / 2 - RING_REACH - RING;
  const ringLen = 2 * Math.PI * ringR;
  const ringLayers = useMemo(() => glowLayers(RING, RING_REACH, 14, 0.5), []);
  const waveLayers = useMemo(() => glowLayers(2, 16, 12, 0.7), []);

  // A gentle flicker while holding, then a stronger one once lit.
  const flick = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    flick.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 260, easing: Easing.inOut(Easing.sin) }),
        withTiming(-0.6, { duration: 320, easing: Easing.inOut(Easing.sin) }),
        withTiming(0.5, { duration: 240, easing: Easing.inOut(Easing.sin) }),
        withTiming(-1, { duration: 300, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      true,
    );
  }, [flick, reduce]);
  // Only let the flicker show once there's some fire.
  const flickLive = useDerivedValue(() => flick.value * Math.min(1, hold.value * 1.6 + lit.value));

  // Until it's held, the ring breathes slowly to invite a press.
  const breathe = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(breathe);
    if (!invite || reduce) {
      breathe.set(0);
      return;
    }
    breathe.set(withRepeat(withTiming(1, { duration: 1400, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [invite, reduce, breathe]);
  const breatheStyle = useAnimatedStyle(() => ({
    opacity: (1 - hold.value) * (1 - lit.value) * (0.35 + breathe.value * 0.65),
    transform: [{ scale: 0.85 + breathe.value * 0.15 }],
  }));

  // A ring of light bursts outward the moment the flame catches.
  const wave = useAnimatedStyle(() => ({
    opacity: interpolate(lit.value, [0, 0.06, 0.7], [0, 1, 0], 'clamp'),
    transform: [{ scale: interpolate(lit.value, [0, 0.7], [0.6, 2.4], 'clamp') }],
  }));

  const ringProps = useAnimatedProps(() => ({
    strokeDashoffset: ringLen * (1 - hold.value),
  }));
  const ringStyle = useAnimatedStyle(() => ({ opacity: 1 - lit.value }));

  // The fire fills the cold flame from the bottom up.
  const fill = useAnimatedStyle(() => ({
    height: h * Math.max(hold.value, lit.value > 0 ? 1 : 0),
  }));
  const inner = useAnimatedStyle(() => ({
    transform: [{ translateY: -h * (1 - Math.max(hold.value, lit.value > 0 ? 1 : 0)) }],
  }));

  const flameScale = useAnimatedStyle(() => ({
    transform: [
      {
        translateY: interpolate(lit.value, [0, 0.35, 1], [0, -size * 0.12, -size * 0.06]),
      },
      {
        scale: interpolate(lit.value, [0, 0.35, 1], [1 + hold.value * 0.06, 1.38, 1.22]),
      },
    ],
  }));

  const cold = useAnimatedStyle(() => ({ opacity: 1 - lit.value }));

  const glow = useAnimatedStyle(() => ({
    opacity: Math.min(1, hold.value * 0.6 + lit.value * 0.8),
    transform: [{ scale: 0.8 + hold.value * 0.1 + lit.value * 0.1 }],
  }));

  return (
    <View
      style={{
        width: box,
        height: box,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      {/* Warm light behind the flame: Gaussian falloff, so it has no edge. */}
      <Animated.View pointerEvents="none" style={[styles.center, { width: box * 1.15, height: box * 1.15 }, glow]}>
        <SoftDisc id="pf-glow" size={box * 1.15} color={EMBER} peak={0.6} />
      </Animated.View>
      {/* Until it's held, a faint light breathes around the flame. */}
      <Animated.View pointerEvents="none" style={[styles.center, { width: box * 1.15, height: box * 1.15 }, breatheStyle]}>
        <SoftDisc id="pf-breathe" size={box * 1.15} color={EMBER} peak={0.35} />
      </Animated.View>
      {/* The moment it catches, a soft ring of light rolls outward. */}
      <Animated.View pointerEvents="none" style={[styles.center, { width: box, height: box }, wave]}>
        <Svg width={box} height={box}>
          {waveLayers.map((l) => (
            <Circle key={l.width} cx={box / 2} cy={box / 2} r={box * 0.3} stroke="#FFC27A" strokeOpacity={l.opacity} strokeWidth={l.width} fill="none" />
          ))}
        </Svg>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, ringStyle]}>
        <Svg width={box} height={box}>
          <Circle cx={box / 2} cy={box / 2} r={ringR} stroke="rgba(255,255,255,0.08)" strokeWidth={RING} fill="none" />
          <Defs>
            <Mask id="pf-ring" maskUnits="userSpaceOnUse" x={0} y={0} width={box} height={box}>
              <AnimatedCircle
                cx={box / 2}
                cy={box / 2}
                r={ringR}
                stroke="#fff"
                strokeWidth={RING + RING_REACH * 2}
                fill="none"
                strokeDasharray={`${ringLen} ${ringLen}`}
                animatedProps={ringProps}
                transform={`rotate(-90 ${box / 2} ${box / 2})`}
              />
            </Mask>
          </Defs>
          {/* The filled part of the ring glows like the Focus ring. */}
          <G mask="url(#pf-ring)">
            {ringLayers.map((l) => (
              <Circle key={l.width} cx={box / 2} cy={box / 2} r={ringR} stroke={EMBER} strokeOpacity={l.opacity} strokeWidth={l.width} fill="none" />
            ))}
            <Circle cx={box / 2} cy={box / 2} r={ringR} stroke="#FFB36B" strokeWidth={RING} fill="none" />
          </G>
        </Svg>
      </Animated.View>

      <Embers size={size} lit={lit} reduce={reduce} />

      <Animated.View style={[{ width: size, height: h }, flameScale]}>
        <Animated.View style={cold}>
          <ColdFlame size={size} />
        </Animated.View>
        <Animated.View style={[styles.fill, fill]}>
          <Animated.View style={[{ width: size, height: h, position: 'absolute', top: 0 }, inner]}>
            <FlameArt size={size} flick={flickLive} />
          </Animated.View>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

/** Ring stroke and how far its light spreads. */
const RING = 5;
const RING_REACH = 12;

/** A round light that fades out like a Gaussian: bright in the middle, no visible edge. */
function SoftDisc({ id, size, color, peak, cy = 0.5 }: { id: string; size: number; color: string; peak: number; cy?: number }) {
  const stops = useMemo(() => gaussianStops(peak), [peak]);
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy={`${cy * 100}%`} r="50%" fx="50%" fy={`${cy * 100}%`}>
          {stops.map(([o, a]) => (
            <Stop key={o} offset={o} stopColor={color} stopOpacity={a} />
          ))}
        </RadialGradient>
      </Defs>
      <Rect x={0} y={0} width={size} height={size} fill={`url(#${id})`} />
    </Svg>
  );
}

const EMBER_COUNT = 22;

/** Sparks that shoot up and drift out of the flame once it's lit. */
function Embers({ size, lit, reduce }: { size: number; lit: SharedValue<number>; reduce: boolean }) {
  const list = useMemo(
    () =>
      Array.from({ length: EMBER_COUNT }, (_, i) => ({
        dx: (((i * 37) % 21) - 10) / 10, // -1 … 1, spread evenly but unordered
        rise: 0.9 + ((i * 53) % 10) / 9,
        r: 2.5 + ((i * 29) % 4),
        delay: (i % 6) * 110,
        dur: 900 + ((i * 41) % 6) * 120,
        color: i % 3 === 0 ? '#FFE08A' : i % 3 === 1 ? EMBER : '#FF5A1F',
      })),
    [],
  );
  if (reduce) return null;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      {list.map((e, i) => (
        <Ember key={i} e={e} size={size} lit={lit} />
      ))}
    </View>
  );
}

function Ember({
  e,
  size,
  lit,
}: {
  e: {
    dx: number;
    rise: number;
    r: number;
    delay: number;
    dur: number;
    color: string;
  };
  size: number;
  lit: SharedValue<number>;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(e.delay, withRepeat(withTiming(1, { duration: e.dur, easing: Easing.out(Easing.quad) }), -1, false));
  }, [p, e]);
  const style = useAnimatedStyle(() => {
    const on = lit.value > 0.05 ? 1 : 0;
    return {
      opacity: on * interpolate(p.value, [0, 0.15, 0.7, 1], [0, 1, 0.7, 0]),
      transform: [
        {
          translateX: e.dx * size * 0.75 * p.value + Math.sin(p.value * 6 + e.dx * 3) * 6,
        },
        { translateY: size * 0.35 - size * 1.35 * e.rise * p.value },
        { scale: 1 - p.value * 0.6 },
      ],
    };
  });
  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          width: e.r * 2,
          height: e.r * 2,
          borderRadius: e.r,
          backgroundColor: e.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  center: { position: 'absolute', alignSelf: 'center' },
});
