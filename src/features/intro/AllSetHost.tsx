import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Text, tap } from '@/components/ui';
import { OB_FONTS } from '@/features/onboarding/fonts';
import { useSettings } from '@/store/hooks';
import { t } from '@/lib/i18n';

import { allSetOpen, hideAllSet, subscribeAllSet } from './allSet';
import { LogoMark } from './LogoMark';

/** The onboarding's green, so the burst carries on from the setup screens. */
const GLOW = ['#3FD68A', '#14965A', '#0B3D2A'] as const;
const COLORS = ['#FF3B1F', '#FFC93C', '#4F6BFF', '#A35BFF', '#02C39A', '#F59AB0', '#FFFFFF', '#E8613C', '#7AE7FF'];
const PIECES = 64;
/** How long the burst stays before it fades to the home screen. */
const HOLD = 2100;
const BURST = 1900;
const SAMPLES = 10;

interface Piece {
  color: string;
  w: number;
  h: number;
  round: boolean;
  x: number[];
  y: number[];
  spin: number;
  delay: number;
}

/** Each piece flies out from just above the middle, slows, then falls. */
function makePieces(width: number, height: number): Piece[] {
  const out: Piece[] = [];
  for (let i = 0; i < PIECES; i++) {
    const a = (i / PIECES) * Math.PI * 2 + Math.random() * 0.4;
    const v = (0.35 + Math.random() * 0.45) * Math.max(width, 360);
    const vx = Math.cos(a) * v;
    const vy = Math.sin(a) * v - height * 0.18;
    const fall = height * (0.55 + Math.random() * 0.35);
    const xs: number[] = [];
    const ys: number[] = [];
    for (let s = 0; s <= SAMPLES; s++) {
      const p = s / SAMPLES;
      const out1 = 1 - (1 - p) * (1 - p); // fast out, slowing down
      xs.push(vx * out1);
      ys.push(vy * out1 + fall * p * p);
    }
    const kind = i % 3;
    out.push({
      color: COLORS[i % COLORS.length],
      w: kind === 2 ? 10 : 8,
      h: kind === 0 ? 16 : kind === 1 ? 8 : 10,
      round: kind === 1,
      x: xs,
      y: ys,
      spin: (Math.random() < 0.5 ? -1 : 1) * (1 + Math.random() * 3),
      delay: i % 4 === 0 ? 140 : 0,
    });
  }
  return out;
}

/**
 * The green wash behind the burst. Sized in points from its own layout: a
 * "100%" SVG on iOS can keep the size it had when the modal first laid out,
 * which left a band of the plain dark green down the right-hand side.
 */
function AllSetGlow() {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((o) => (o.w === w && o.h === h ? o : { w, h }));
      }}>
      {size.h > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <RadialGradient id="allset" cx={size.w * 0.5} cy={size.h * 0.4} rx={size.w * 1.3} ry={size.h * 0.62} gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={GLOW[0]} stopOpacity={0.9} />
              <Stop offset="0.5" stopColor={GLOW[1]} stopOpacity={0.6} />
              <Stop offset="1" stopColor={GLOW[2]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill="url(#allset)" />
        </Svg>
      )}
    </View>
  );
}

const INPUT = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);

/**
 * "You're all set": shown once, right after first-time setup. A colourful
 * confetti burst over the onboarding green, the Do It tick drawing itself,
 * then it fades away to the home screen. Tap to skip.
 */
export function AllSetHost() {
  const open = useSyncExternalStore(subscribeAllSet, allSetOpen, allSetOpen);
  const { name } = useSettings();
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(() => (open ? makePieces(width, height) : []), [open, width, height]);
  const [burst] = useState(() => new Animated.Value(0));
  const [late] = useState(() => new Animated.Value(0));
  const [draw] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0.6));
  const [fade] = useState(() => new Animated.Value(0));
  const [words] = useState(() => new Animated.Value(0));
  const [reduce, setReduce] = useState(false);

  const close = () => {
    Animated.timing(fade, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => hideAllSet());
  };

  useEffect(() => {
    if (!open) return;
    let live = true;
    const timers: ReturnType<typeof setTimeout>[] = [];
    [burst, late, draw, words, fade].forEach((v) => v.setValue(0));
    pop.setValue(0.6);
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((r) => {
        if (!live) return;
        setReduce(r);
        tap('success');
        if (r) {
          draw.setValue(1);
          pop.setValue(1);
          words.setValue(1);
          Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        } else {
          Animated.parallel([
            Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }),
            Animated.spring(pop, { toValue: 1, damping: 9, stiffness: 180, useNativeDriver: true }),
            Animated.timing(draw, { toValue: 1, duration: 380, delay: 160, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
            Animated.timing(burst, { toValue: 1, duration: BURST, delay: 120, easing: Easing.linear, useNativeDriver: true }),
            Animated.timing(late, { toValue: 1, duration: BURST, delay: 260, easing: Easing.linear, useNativeDriver: true }),
            Animated.spring(words, { toValue: 1, damping: 12, stiffness: 160, delay: 260, useNativeDriver: true }),
          ]).start();
        }
        timers.push(setTimeout(() => live && close(), r ? 1600 : HOLD));
      });
    return () => {
      live = false;
      timers.forEach(clearTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const first = name.trim();
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={close} statusBarTranslucent>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={t('Continue')}>
        <Animated.View style={[styles.wrap, { backgroundColor: GLOW[2], opacity: fade }]}>
          <AllSetGlow />

          {!reduce && (
            <View pointerEvents="none" style={[styles.origin, { top: height * 0.4 }]}>
              {pieces.map((p, i) => {
                const v = p.delay ? late : burst;
                return (
                  <Animated.View
                    key={i}
                    style={[
                      styles.piece,
                      {
                        width: p.w,
                        height: p.h,
                        borderRadius: p.round ? p.w : 2,
                        backgroundColor: p.color,
                        opacity: v.interpolate({ inputRange: [0, 0.02, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                        transform: [
                          { translateX: v.interpolate({ inputRange: INPUT, outputRange: p.x }) },
                          { translateY: v.interpolate({ inputRange: INPUT, outputRange: p.y }) },
                          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin * 360}deg`] }) },
                        ],
                      },
                    ]}
                  />
                );
              })}
            </View>
          )}

          <Animated.View style={{ transform: [{ scale: pop }], marginBottom: 28 }}>
            <LogoMark size={112} draw={draw} />
          </Animated.View>
          <Animated.View
            style={{
              alignItems: 'center',
              opacity: words,
              transform: [{ translateY: words.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }],
            }}>
            <Text color="#FFFFFF" style={[OB_FONTS.display, styles.title]} accessibilityRole="header">
              {first ? t('You’re all set, {name}!', { name: first }) : t('You’re all set!')}
            </Text>
            <Text color="rgba(255,255,255,0.78)" style={[OB_FONTS.textMedium, styles.sub]}>
              {t('Your day is ready. Let’s get it done.')}
            </Text>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, overflow: 'hidden' },
  origin: { position: 'absolute', left: '50%', width: 0, height: 0 },
  piece: { position: 'absolute' },
  title: { fontSize: 38, lineHeight: 42, textAlign: 'center', letterSpacing: -0.5 },
  sub: { fontSize: 16, marginTop: 10, textAlign: 'center' },
});
