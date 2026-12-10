import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';

import { Icon } from '@/components/ui';

/**
 * "Flame flares, day lands." Call play() and the flame jumps up, glows, throws
 * three embers and settles with a flicker; a beat later the day count drops in
 * from above and bounces into place. With Reduce Motion on, nothing moves.
 */
export function useStreakFlare() {
  const [flare] = useState(() => new Animated.Value(0));
  const [embers] = useState(() => new Animated.Value(0));
  const [land] = useState(() => new Animated.Value(1));
  const reduce = useRef(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((r) => live && (reduce.current = r))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (r) => (reduce.current = r));
    return () => {
      live = false;
      sub.remove();
    };
  }, []);

  const play = useCallback(
    ({ withDay = true }: { withDay?: boolean } = {}) => {
      if (reduce.current) {
        land.setValue(1);
        return;
      }
      flare.stopAnimation();
      embers.stopAnimation();
      land.stopAnimation();
      flare.setValue(0);
      embers.setValue(0);
      if (withDay) land.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(flare, { toValue: 1, duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
          Animated.spring(flare, { toValue: 0, friction: 3, tension: 120, useNativeDriver: true }),
        ]),
        Animated.timing(embers, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        withDay
          ? Animated.sequence([
              Animated.delay(190),
              Animated.spring(land, { toValue: 1, friction: 4.5, tension: 150, useNativeDriver: true }),
            ])
          : Animated.delay(0),
      ]).start();
    },
    [flare, embers, land],
  );

  return { flare, embers, land, play };
}

/** Day count style that drops in from above as `land` goes 0 → 1. */
export function landStyle(land: Animated.Value, drop: number) {
  return {
    opacity: land.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' as const }),
    transform: [
      { translateY: land.interpolate({ inputRange: [0, 1], outputRange: [-drop, 0] }) },
      { scale: land.interpolate({ inputRange: [0, 1], outputRange: [1.25, 1] }) },
    ],
  };
}

/** The flame itself, with its glow, embers and (when lit) a slow idle flicker. */
export function StreakFlame({
  size,
  color,
  lit,
  flare,
  embers,
  idle = false,
}: {
  size: number;
  color: string;
  lit: boolean;
  flare: Animated.Value;
  embers: Animated.Value;
  idle?: boolean;
}) {
  const flicker = useFlicker(idle && lit);
  const box = size * 1.6;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Warm glow behind the flame */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: box,
          height: box,
          borderRadius: box / 2,
          backgroundColor: color,
          opacity: flare.interpolate({ inputRange: [0, 1], outputRange: [0, 0.22], extrapolate: 'clamp' }),
          transform: [{ scale: flare.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1], extrapolate: 'clamp' }) }],
        }}
      />
      {/* Embers that rise and fade */}
      {lit &&
        EMBERS.map((e, i) => (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: Math.max(3, size * e.r),
              height: Math.max(3, size * e.r),
              borderRadius: size,
              backgroundColor: color,
              opacity: embers.interpolate({ inputRange: [0, 0.1, 0.6, 1], outputRange: [0, 1, 0.8, 0] }),
              transform: [
                { translateX: embers.interpolate({ inputRange: [0, 1], outputRange: [0, size * e.x] }) },
                { translateY: embers.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.1, -size * e.y] }) },
              ],
            }}
          />
        ))}
      <Animated.View
        style={{
          transform: [
            { translateY: flare.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.14] }) },
            { scale: flare.interpolate({ inputRange: [0, 1], outputRange: [1, 1.4] }) },
            { rotate: flare.interpolate({ inputRange: [-0.3, 0, 0.5, 1], outputRange: ['6deg', '0deg', '-10deg', '7deg'] }) },
            // Idle flicker: stretch a touch taller from the base.
            { translateY: flicker.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.03] }) },
            { scaleY: flicker.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) },
            { scaleX: flicker.interpolate({ inputRange: [0, 1], outputRange: [1, 0.97] }) },
          ],
        }}>
        <Icon name={lit ? 'flame' : 'flame-outline'} size={size} color={color} />
      </Animated.View>
    </View>
  );
}

const EMBERS = [
  { x: -0.42, y: 0.95, r: 0.09 },
  { x: 0.05, y: 1.2, r: 0.07 },
  { x: 0.45, y: 0.85, r: 0.08 },
];

/** A slow, uneven flicker while the flame is lit. Off with Reduce Motion. */
function useFlicker(on: boolean) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) {
      v.setValue(0);
      return;
    }
    let loop: Animated.CompositeAnimation | null = null;
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((r) => {
        if (!live || r) return;
        const step = (to: number, ms: number) => Animated.timing(v, { toValue: to, duration: ms, easing: Easing.inOut(Easing.sin), useNativeDriver: true });
        loop = Animated.loop(Animated.sequence([step(1, 700), step(0.35, 500), step(0.8, 600), step(0, 900), Animated.delay(1400)]));
        loop.start();
      });
    return () => {
      live = false;
      loop?.stop();
    };
  }, [on, v]);
  return v;
}
