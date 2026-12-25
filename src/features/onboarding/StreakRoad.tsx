import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, G, Mask, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, Text, tap } from '@/components/ui';
import { t, tk } from '@/lib/i18n';

import { OB_FONTS } from './fonts';
import { EMBER, FlameArt } from './PromiseFlame';
import { glowLayers } from './softGlow';

/** How far the light spreads either side of the lit road. */
const GLOW_REACH = 18;

/** Plain markers along the way. No day promises a habit: how long that takes differs a lot between people. */
const MILESTONES = [
  { day: 1, label: tk('Today') },
  { day: 7, label: tk('First week') },
  { day: 50, label: tk('Halfway there') },
  { day: 100, label: tk('The new you') },
] as const;

const SAMPLES = 64;
/** Below this road height the middle labels would sit on top of each other, so only the ends keep theirs. */
const LABELS_H = 165;
/** Room for a milestone label ("Day 100" / "The new you", longer in some languages). */
const LABEL_W = 150;
const RUN_MS = 4800;

/**
 * How far from the middle the road can swing and still be on the mountain, `below`
 * points under the summit. Measured from the K2 print (peak-3.webp), which is as wide
 * as the screen: each side widens about 1.05 points per point down. The road and
 * its light need a little of that.
 */
const onMountain = (below: number, W: number) => Math.max(0, below * 1.05 - 2 * ((W + 48) / 393));

/** Where a day sits along the road: early days get more room than late ones. */
const dayToT = (day: number) => Math.sqrt((day - 1) / 99);

/**
 * The streak as a winding road. When `active` turns on, a flame travels from
 * Day 1 at the bottom to Day 100 at the top, lighting the road behind it; the
 * big counter runs with it and each milestone lights up as it's passed.
 */
export function StreakRoad({ width, height, active, reduce }: { width: number; height: number; active: boolean; reduce: boolean }) {
  const roadTop = 112; // room for the big counter
  const H = height - roadTop;
  const W = width;

  // Sample the road once: x zig-zags while y climbs, in tighter bends as the mountain narrows.
  const road = useMemo(() => {
    const ts: number[] = [];
    const xs: number[] = [];
    const ys: number[] = [];
    const cum: number[] = [];
    let len = 0;
    for (let i = 0; i <= SAMPLES; i++) {
      const tt = i / SAMPLES;
      const y = H - 18 - tt * (H - 36);
      const x = W * 0.5 - Math.min(W * 0.36, onMountain(y - 18, W)) * Math.cos(tt * Math.PI * 2.5);
      if (i > 0) len += Math.hypot(x - xs[i - 1], y - ys[i - 1]);
      ts.push(tt);
      xs.push(x);
      ys.push(y);
      cum.push(len);
    }
    const d = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join(' ');
    return { ts, xs, ys, cum, len, d };
  }, [W, H]);

  const p = useSharedValue(reduce ? 1 : 0);
  const [day, setDay] = useState(reduce ? 100 : 1);

  useEffect(() => {
    if (!active) return;
    cancelAnimation(p);
    if (reduce) {
      p.set(1);
      return;
    }
    // Start over each time the slide comes back into view.
    p.set(0);
    p.set(withDelay(350, withTiming(1, { duration: RUN_MS, easing: Easing.inOut(Easing.cubic) })));
  }, [active, reduce, p]);

  // The counter follows the flame; a tap as each milestone lights up.
  const onDay = useCallback(
    (d: number, prev: number) => {
      setDay(d);
      if (reduce || d <= prev) return;
      const hit = MILESTONES.find((m) => prev < m.day && d >= m.day);
      if (hit) tap(hit.day === 100 ? 'success' : 'light');
    },
    [reduce],
  );
  useAnimatedReaction(
    () => Math.round(1 + 99 * p.value * p.value),
    (d, prev) => {
      if (d !== prev) scheduleOnRN(onDay, d, prev ?? d);
    },
  );

  // The little flame flickers as it travels.
  const flick = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    flick.set(withRepeat(withSequence(withTiming(1, { duration: 220 }), withTiming(-0.8, { duration: 260 }), withTiming(0.4, { duration: 200 })), -1, true));
  }, [reduce, flick]);

  const glow = useMemo(() => glowLayers(4, GLOW_REACH, 16, 0.5), []);

  const litProps = useAnimatedProps(() => ({
    strokeDashoffset: road.len - interpolate(p.value, road.ts, road.cum),
  }));
  const marker = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(p.value, road.ts, road.xs) - 22 }, { translateY: interpolate(p.value, road.ts, road.ys) - 46 }],
  }));

  return (
    <View style={{ width: W, height }}>
      <View style={styles.counter} accessible accessibilityRole="text" accessibilityLabel={t('Day {n}', { n: day })}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.dayNum, OB_FONTS.display, { fontVariant: ['tabular-nums'] }]} color="#fff">
          {t('Day {n}', { n: day })}
        </Text>
      </View>

      <View
        style={{
          // A map, not text: it keeps its sides in Arabic and Urdu, so each label stays by its stop.
          direction: 'ltr',
          position: 'absolute',
          left: 0,
          top: roadTop,
          width: W,
          height: H,
        }}>
        <Svg width={W} height={H}>
          <Path d={road.d} stroke="rgba(143,160,214,0.35)" strokeWidth={3} strokeDasharray="1 9" strokeLinecap="round" fill="none" />
          <Defs>
            {/* Only the part of the road the flame has covered shows: one animated path reveals the whole glow. */}
            <Mask id="road-lit" maskUnits="userSpaceOnUse" x={0} y={0} width={W} height={H}>
              <AnimatedPath
                d={road.d}
                stroke="#fff"
                strokeWidth={GLOW_REACH * 2 + 4}
                strokeLinecap="round"
                fill="none"
                // The gap outlasts the road: at equal lengths the next dash starts right at Day 100, and iPhone draws its round tip there.
                strokeDasharray={`${road.len} ${road.len * 2}`}
                animatedProps={litProps}
              />
            </Mask>
          </Defs>
          <G mask="url(#road-lit)">
            {glow.map((l) => (
              <Path
                key={l.width}
                d={road.d}
                stroke={EMBER}
                strokeOpacity={l.opacity}
                strokeWidth={l.width}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            ))}
            <Path d={road.d} stroke="#FFB36B" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          </G>
        </Svg>

        {MILESTONES.map((m) => {
          const i = Math.round(dayToT(m.day) * SAMPLES);
          const x = road.xs[i];
          const y = road.ys[i];
          const on = day >= m.day;
          const last = m.day === 100;
          const left = x > W / 2;
          return (
            <View key={m.day} style={[styles.milestone, { left: x - 13, top: y - 13 }]} pointerEvents="none">
              <Pop on={on && !reduce}>
                <View
                  style={[
                    styles.stop,
                    on && {
                      backgroundColor: last ? '#FFD23F' : EMBER,
                      borderColor: last ? '#FFD23F' : EMBER,
                    },
                  ]}>
                  {on && <Icon name={last ? 'trophy' : 'checkmark'} size={14} color="#121B36" />}
                </View>
              </Pop>
              {/* A fixed-width slot beside the 26 pt stop, so the pill sizes to its text instead of the stop's width. */}
              {(H >= LABELS_H || m.day === 1 || last) && (
                <View style={[styles.labelSlot, left ? { right: 34, alignItems: 'flex-end' } : { left: 34, alignItems: 'flex-start' }]}>
                  <View style={styles.label}>
                    <Text
                      numberOfLines={1}
                      style={[styles.labelDay, OB_FONTS.textBold, left && { textAlign: 'right' }]}
                      color={on ? (last ? '#FFD23F' : EMBER) : '#8A97C2'}>
                      {t('Day {n}', { n: m.day })}
                    </Text>
                    <Text numberOfLines={1} style={[styles.labelText, OB_FONTS.textMedium, left && { textAlign: 'right' }]} color={on ? '#fff' : '#8A97C2'}>
                      {t(m.label)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          );
        })}

        <Animated.View pointerEvents="none" style={[styles.marker, marker]}>
          <FlameArt size={44} flick={flick} />
        </Animated.View>
      </View>
    </View>
  );
}

const AnimatedPath = Animated.createAnimatedComponent(Path);

/** Springs a milestone up with a ring of light when the flame reaches it. */
function Pop({ on, children }: { on: boolean; children: React.ReactNode }) {
  const v = useSharedValue(0);
  useEffect(() => {
    if (on) {
      v.set(0);
      v.set(withSpring(1, { damping: 9, stiffness: 220 }));
    } else v.set(0);
  }, [on, v]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: on ? interpolate(v.value, [0, 0.5, 1], [0.6, 1.35, 1]) : 1 }] }));
  const ring = useAnimatedStyle(() => ({
    opacity: on ? interpolate(v.value, [0, 0.3, 1], [0.8, 0.6, 0], 'clamp') : 0,
    transform: [{ scale: 1 + v.value * 1.2 }],
  }));
  return (
    <View>
      <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: 20, borderWidth: 2, borderColor: EMBER }, ring]} />
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  counter: { height: 96, justifyContent: 'center' },
  dayNum: { fontSize: 76, lineHeight: 84, letterSpacing: -3 },
  milestone: { position: 'absolute', width: 26, height: 26 },
  stop: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#4A5A8C',
    backgroundColor: '#121B36',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelSlot: { position: 'absolute', top: -6, width: LABEL_W },
  label: { maxWidth: LABEL_W, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(14,21,46,0.85)' },
  labelDay: { fontSize: 13 },
  labelText: { fontSize: 13 },
  marker: { position: 'absolute', left: 0, top: 0 },
});
