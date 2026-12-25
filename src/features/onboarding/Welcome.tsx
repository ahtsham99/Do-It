import { useCallback, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
  type AccessibilityActionEvent,
  type ImageSourcePropType,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  cancelAnimation,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, Press, Text, tap } from '@/components/ui';
import { markWelcomeReady } from '@/features/intro/welcomeReady';
import { useTopInset } from '@/hooks/useTopInset';
import { cloudSupported } from '@/lib/cloudBackup';
import { layoutRTL, t, tk } from '@/lib/i18n';
import { markPromise } from '@/store/actions/stats';
import { useTheme } from '@/theme';

import { OB_FONTS } from './fonts';
import { NudgeStack } from './NudgeStack';
import { EMBER, PromiseFlame } from './PromiseFlame';
import { gaussianStops } from './softGlow';
import { StreakRoad } from './StreakRoad';

/**
 * Every slide shares one navy: light centre, strong middle, deep edge. The deep
 * edge is also the ink of the two-colour mountain prints, so each print fades into
 * it under the words. Forest green and orange are the only accents.
 *
 * `peak` is the print: its size in pixels, and the pixel that's pinned to a spot
 * in the slide (`ay` rows down; `ax`, when set, is centred across the screen).
 */
const NAVY = ['#2C3F78', '#17224A', '#0E183A'] as const;
const SLIDES = [
  {
    key: 'plan',
    peak: { src: require('../../../assets/images/welcome/peak-1.webp'), w: 1320, h: 2476, ay: 1508 },
    title: [tk('Remember it.'), tk('Start it.')],
    body: tk('Things you put off get forgotten. Do It keeps them in front of you until they’re done.'),
  },
  {
    key: 'nudge',
    peak: { src: require('../../../assets/images/welcome/peak-2.webp'), w: 1320, h: 2921, ay: 1411 },
    title: [tk('We won’t let'), tk('it slip.')],
    body: tk('Gentle at first. Firmer each time you put it off. You choose how pushy.'),
  },
  {
    key: 'streak',
    peak: { src: require('../../../assets/images/welcome/peak-3.webp'), w: 1320, h: 2594, ax: 631, ay: 739 },
    title: [tk('Small steps.'), tk('Big streaks.')],
    body: tk('Day by day, it becomes who you are. Miss a day? That’s fine. Just never miss two in a row.'),
  },
  {
    key: 'promise',
    peak: { src: require('../../../assets/images/welcome/peak-4.webp'), w: 1320, h: 2472, ay: 1404 },
    title: [tk('“I’ll do the'), tk('hard work.”')],
    body: tk('Especially when you don’t feel like it. Do It will nudge you and count every day you keep your word.'),
  },
] as const;
const LAST = SLIDES.length - 1;

const INK = '#111111';
/** The logo's green, for ticks. */
const FOREST = '#1F7A4D';
/** How long the flame must be held to make the promise. */
const HOLD_MS = 2400;
/** How long the fire and "Promise made." stay before setup starts, and the fade into it. */
const FIRE_MS = 3200;
const LEAVE_MS = 500;
/** The buzzes while holding: soft at first, firmer near the end. */
const BUZZES = 9;
/** Natural heights of the pictures; they shrink to fit shorter screens. */
const PLAN_H = 340;
/** Slide 1's cards are drawn a little smaller than natural, to leave room for the mountain. */
const PLAN_SCALE = 0.84;
const NUDGE_H = 250;
const FLAME_H = 270;
/** The page's own top gap plus the "Hold the flame" hint under it. */
const HINT_ROOM = 60;
const QUOTES = /^[“"„«「『]/;
/** Card shadows are tinted navy, not grey. */
const CARD_SHADOW = { boxShadow: '0px 14px 32px rgba(8,14,38,0.5)' } as const;

/**
 * First thing a new person sees: four slides that come apart smoothly as you
 * swipe, every piece drifting at its own pace. The plan, the nudges that won't
 * let it slip, the streak road from Day 1 to Day 100, and finally a promise
 * made by holding the flame: the page goes quiet, the fire slowly catches, and
 * Do It confirms the promise.
 */
export function Welcome({ onStart, onRestore, restoring }: { onStart: () => void; onRestore: () => void; restoring: boolean }) {
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const { c } = useTheme();
  const win = useWindowDimensions();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const w = size.w || win.width;
  const h = size.h || win.height;
  const [bottomH, setBottomH] = useState(330);
  // Room left for the pictures between the top and the words, on any screen.
  const heroH = Math.max(200, h - bottomH - top - 24);

  const [page, setPage] = useState(0);
  const [settled, setSettled] = useState(0);
  const reduce = useReducedMotion();
  const scroller = useAnimatedRef<Animated.ScrollView>();

  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({ onScroll: (e) => x.set(e.contentOffset.x) });
  useAnimatedReaction(
    () => (w ? Math.max(0, Math.min(LAST, Math.round(x.value / w))) : 0),
    (p, prev) => {
      if (p !== prev) scheduleOnRN(setPage, p);
    },
  );
  // A slide only counts as arrived once the swipe has come to rest on it, so
  // its animation never starts halfway through a swipe.
  useAnimatedReaction(
    () => {
      if (!w) return 0;
      const i = x.value / w;
      return Math.abs(i - Math.round(i)) < 0.01 ? Math.round(i) : -1;
    },
    (p, prev) => {
      if (p !== prev) scheduleOnRN(setSettled, p);
    },
  );

  // The promise: `hold` fills while pressed, `lit` plays the fire, `leave` fades into setup.
  const hold = useSharedValue(0);
  const lit = useSharedValue(0);
  const leave = useSharedValue(0);
  const done = useRef(false);
  const [promised, setPromised] = useState(false);
  const [holding, setHolding] = useState(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setPromised(true);
    markPromise();
    tap('success');
    AccessibilityInfo.announceForAccessibility(`${t('Promise made.')} ${t('Today is day 1. Do It will hold you to it.')}`);
    if (reduce) {
      lit.set(1);
      setTimeout(onStart, 2000);
      return;
    }
    lit.set(withTiming(1, { duration: 1100, easing: Easing.out(Easing.cubic) }));
    leave.set(withDelay(FIRE_MS - LEAVE_MS, withTiming(1, { duration: LEAVE_MS, easing: Easing.in(Easing.quad) })));
    setTimeout(onStart, FIRE_MS);
  }, [lit, leave, onStart, reduce]);

  const startHold = useCallback(() => {
    if (done.current) return;
    tap('light');
    cancelAnimation(hold);
    hold.set(
      // Holding is the promise itself, so it takes the same time with Reduce Motion (which would finish it at once).
      withTiming(1, { duration: HOLD_MS * (1 - hold.get()), easing: Easing.in(Easing.sin), reduceMotion: ReduceMotion.Never }, (ok) => {
        if (ok) scheduleOnRN(finish);
      }),
    );
  }, [hold, finish]);

  const endHold = useCallback(() => {
    if (done.current) return;
    cancelAnimation(hold);
    hold.set(withTiming(0, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [hold]);

  // Soft buzzes as the fire climbs.
  useAnimatedReaction(
    () => Math.floor(hold.value * BUZZES),
    (n, prev) => {
      if (prev !== null && n > prev && n < BUZZES) scheduleOnRN(tap, n > BUZZES * 0.6 ? 'medium' : 'light');
    },
  );
  useAnimatedReaction(
    () => hold.value > 0.06,
    (on, prev) => {
      if (prev !== null && on !== prev) scheduleOnRN(setHolding, on);
    },
  );

  const onA11y = useCallback((e: AccessibilityActionEvent) => e.nativeEvent.actionName === 'activate' && finish(), [finish]);

  const next = () => scroller.current?.scrollTo({ x: (page + 1) * w, animated: true });

  // While it's held, night falls over the mountain and the rest of the page goes
  // quiet, so there's only the fire. Its warm light spreads as it catches.
  const dusk = useAnimatedStyle(() => ({ opacity: Math.max(hold.value, lit.value) * 0.74 }));
  const warm = useAnimatedStyle(() => ({ opacity: Math.max(hold.value * hold.value * 0.55, lit.value) }));
  const quiet = useAnimatedStyle(() => ({ opacity: lit.value > 0 ? 0 : 1 - Math.min(1, hold.value * 2.5) }));
  // The words and the button step aside for "Promise made."
  const before = useAnimatedStyle(() => ({ opacity: interpolate(lit.value, [0, 0.35], [1, 0], 'clamp') }));
  const after = useAnimatedStyle(() => ({
    opacity: interpolate(lit.value, [0.4, 0.95], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(lit.value, [0.4, 1], [18, 0], 'clamp') }],
  }));
  const fadeOut = useAnimatedStyle(() => ({ opacity: leave.value }));

  const last = page === LAST;
  const fit = (natural: number) => Math.min(1, heroH / natural);
  // The cards sit a little smaller, so Nanga Parbat and the hiker show beneath them.
  const planScale = Math.min(PLAN_SCALE, heroH / PLAN_H);
  // The flame leaves room for its hint, so the hint never touches the promise on a short screen.
  const flameScale = Math.min(1, (heroH - HINT_ROOM) / FLAME_H);
  // Where each print's pinned pixel goes: Nanga Parbat's summit just under the
  // cards, Everest's under the tone pills, K2's summit exactly at the road's
  // Day 100 stop (StreakRoad puts it 112 + 18 below its top), and the far
  // horizon of the summit picture under the "hold the flame" hint.
  const peakAt = [top + 20 + PLAN_H * planScale - 6, top + 20 + NUDGE_H * fit(NUDGE_H) + 60, top + 12 + 112 + 18, top + 20 + FLAME_H * flameScale + 50];
  const wordsTop = h - bottomH;

  return (
    <View
      style={{ flex: 1, overflow: 'hidden', backgroundColor: NAVY[2] }}
      onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {SLIDES.map((s, i) => (
        <Fade key={s.key} x={x} index={i} w={w} style={StyleSheet.absoluteFill}>
          <Glow id={s.key} colors={NAVY} />
          <Peak peak={s.peak} w={w} at={peakAt[i]} onReady={i === 0 ? markWelcomeReady : undefined} />
          <Shade id={s.key} color={NAVY[2]} w={w} h={h} from={wordsTop - 20} to={wordsTop + 170} />
        </Fade>
      ))}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: NAVY[2] }, dusk]} />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, warm]}>
        <WarmLight cy={(top + 20 + (FLAME_H * flameScale) / 2) / h} />
      </Animated.View>

      <Animated.ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        scrollEnabled={!promised}
        // The slides always run left to right. In Arabic and Urdu the scroll would
        // count from the other end, and "Get started" never left the first slide.
        style={[StyleSheet.absoluteFill, { direction: 'ltr' }]}>
        <Page w={w} top={top + 20} heroH={heroH}>
          <Fade x={x} index={0} w={w}>
            <Fit scale={planScale} natural={PLAN_H}>
              <PlanHero x={x} w={w} />
            </Fit>
          </Fade>
        </Page>
        <Page w={w} top={top + 20} heroH={heroH}>
          <Drift x={x} index={1} w={w} depth={0.35} fade touch>
            <Fit scale={fit(NUDGE_H)} natural={NUDGE_H}>
              <NudgeStack active={settled === 1} reduce={reduce} />
            </Fit>
          </Drift>
        </Page>
        <Page w={w} top={top + 12} heroH={heroH}>
          <Drift x={x} index={2} w={w} depth={0.3} fade>
            <StreakRoad width={w - 48} height={Math.min(400, heroH)} active={settled === 2} reduce={reduce} />
          </Drift>
        </Page>
        <Page w={w} top={top + 20} heroH={heroH} center>
          <Drift x={x} index={3} w={w} depth={0.45} fade touch>
            <Pressable
              onPressIn={startHold}
              onPressOut={endHold}
              accessibilityRole="button"
              accessibilityLabel={t('Hold the flame to promise')}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={onA11y}
              style={{ alignItems: 'center' }}>
              <Fit scale={flameScale} natural={FLAME_H} center>
                <PromiseFlame size={112} hold={hold} lit={lit} reduce={reduce} invite={settled === LAST} />
              </Fit>
              <Animated.View style={before}>
                <Text style={[styles.hint, OB_FONTS.textBold]} color="rgba(255,255,255,0.85)">
                  {holding ? t('Keep holding…') : t('Hold the flame to promise')}
                </Text>
              </Animated.View>
            </Pressable>
          </Drift>
        </Page>
      </Animated.ScrollView>

      <View pointerEvents="none" style={{ flex: 1 }} />
      <View pointerEvents={promised ? 'none' : 'box-none'} onLayout={(e) => setBottomH(e.nativeEvent.layout.height)}>
        <Animated.View pointerEvents="none" style={before}>
          <Words x={x} w={w} />
        </Animated.View>

        <View style={[styles.actions, { marginBottom: Math.max(insets.bottom, 12) }]}>
          {last ? (
            <Animated.View style={before}>
              <HoldButton hold={hold} holding={holding} onPressIn={startHold} onPressOut={endHold} onA11y={onA11y} />
            </Animated.View>
          ) : (
            <Press onPress={next} accessibilityRole="button" style={[styles.btn, { backgroundColor: '#fff' }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.btnText, OB_FONTS.textBold]} color={INK}>
                {page === 0 ? t('Get started') : t('Continue')}
              </Text>
            </Press>
          )}
          <Animated.View style={quiet}>
            <Press onPress={onRestore} disabled={restoring} accessibilityRole="button" style={styles.link}>
              {restoring ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.linkText, OB_FONTS.textBold]} color="rgba(255,255,255,0.85)">
                  {cloudSupported ? t('Restore from iCloud or a file') : t('Restore from a backup')}
                </Text>
              )}
            </Press>
            <Text style={[styles.note, OB_FONTS.textMedium]} color="rgba(255,255,255,0.55)">
              {cloudSupported ? t('No account. Backed up to your own iCloud.') : t('No account. Everything stays on this phone.')}
            </Text>
          </Animated.View>
        </View>
      </View>

      {/* The promise, confirmed under the burning flame. */}
      <Animated.View pointerEvents="none" style={[styles.made, { top: wordsTop + 6 }, after]}>
        <Text style={[styles.headline, OB_FONTS.display, { textAlign: 'center' }]} color="#fff">
          {t('Promise made.')}
        </Text>
        <Text style={[styles.body, OB_FONTS.text, { textAlign: 'center' }]} color="rgba(255,255,255,0.86)">
          {t('Today is day 1. Do It will hold you to it.')}
        </Text>
      </Animated.View>

      {/* Fades into the setup screens once the promise is made. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }, fadeOut]} />
    </View>
  );
}

type PeakArt = { src: ImageSourcePropType; w: number; h: number; ax?: number; ay: number };

/**
 * A slide's mountain print, filling the width and pinned so the pixel at
 * (`ax`, `ay`) lands at `at` points down (and the middle, when `ax` is set). Drawn
 * at its exact size, never stretched, so the dots stay round.
 */
function Peak({ peak, w, at, onReady }: { peak: PeakArt; w: number; at: number; onReady?: () => void }) {
  // Scale up just enough that a centred `ax` still leaves no gap at either edge.
  const k = peak.ax == null ? w / peak.w : Math.max(w / peak.w, w / 2 / Math.min(peak.ax, peak.w - peak.ax));
  const left = peak.ax == null ? (w - peak.w * k) / 2 : w / 2 - peak.ax * k;
  // The sky runs well above the peaks, so the print always reaches the top edge.
  const top = Math.min(0, at - peak.ay * k);
  return (
    <Image
      source={peak.src}
      onLoadEnd={onReady}
      fadeDuration={0}
      style={{ position: 'absolute', left, top, width: peak.w * k, height: peak.h * k }}
      accessibilityIgnoresInvertColors
    />
  );
}

/** Fades the print into the slide's colour behind the words, so they always read. */
function Shade({ id, color, w, h, from, to }: { id: string; color: string; w: number; h: number; from: number; to: number }) {
  return (
    <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={`shade-${id}`} x1="0" y1={from} x2="0" y2={to} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity={0} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.85} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={from} width={w} height={h - from} fill={`url(#shade-${id})`} />
    </Svg>
  );
}

/** One slide's picture area: full width, from the top down to just above the words. */
function Page({ w, top, heroH, center, children }: { w: number; top: number; heroH: number; center?: boolean; children: React.ReactNode }) {
  return (
    <View
      style={{
        direction: layoutRTL() ? 'rtl' : 'ltr',
        width: w,
        paddingTop: top,
        paddingHorizontal: 24,
        height: top + heroH,
        alignItems: center ? 'center' : undefined,
      }}>
      {children}
    </View>
  );
}

/** Shrinks a picture drawn for `natural` height so it fits a shorter screen. */
function Fit({ scale, natural, center, children }: { scale: number; natural: number; center?: boolean; children: React.ReactNode }) {
  if (scale >= 1) return <>{children}</>;
  return (
    <View style={{ height: natural * scale, alignItems: center ? 'center' : undefined }}>
      <View style={{ height: natural, transformOrigin: 'top', transform: [{ scale }] }}>{children}</View>
    </View>
  );
}

/** A warm, soft light around the flame: eased stops so there's no visible ring. */
function WarmLight({ cy }: { cy: number }) {
  const stops = gaussianStops(0.7, 16, 0.5);
  // Sized in points from its own layout, like Glow: a "100%" SVG on iOS can keep
  // the size it first had, and then its edges showed as a faint square when the
  // flame caught.
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((o) => (o.w === w && o.h === h ? o : { w, h }));
      }}>
      {size.h > 0 && (
        <Svg width={size.w} height={size.h}>
          <Defs>
            <RadialGradient
              id="ob-warm"
              gradientUnits="userSpaceOnUse"
              cx={size.w / 2}
              cy={size.h * cy}
              rx={size.w * 0.75}
              ry={size.h * 0.48}
              fx={size.w / 2}
              fy={size.h * cy}>
              {stops.map(([o, a]) => (
                <Stop key={o} offset={o} stopColor={mix('#FF9A3C', '#E8611C', Math.min(1, o * 1.6))} stopOpacity={a} />
              ))}
            </RadialGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill="url(#ob-warm)" />
        </Svg>
      )}
    </View>
  );
}

/** The main button on the last slide: hold it (or the flame) and it fills with fire. */
function HoldButton({
  hold,
  holding,
  onPressIn,
  onPressOut,
  onA11y,
}: {
  hold: SharedValue<number>;
  holding: boolean;
  onPressIn: () => void;
  onPressOut: () => void;
  onA11y: (e: AccessibilityActionEvent) => void;
}) {
  const fill = useAnimatedStyle(() => ({ width: `${hold.value * 100}%` }));
  const press = useAnimatedStyle(() => ({ transform: [{ scale: 1 - Math.min(hold.value, 0.25) * 0.12 }] }));
  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={t('Hold to promise')}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onA11y}>
      <Animated.View style={[styles.btn, { backgroundColor: '#fff', overflow: 'hidden' }, press]}>
        <Animated.View style={[styles.btnFill, fill]} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="flame" size={18} color={INK} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.btnText, OB_FONTS.textBold]} color={INK}>
            {holding ? t('Keep holding…') : t('Hold to promise')}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

/** Fades a whole group in as its slide arrives and out as it leaves, so overlapping pieces never show through each other. */
function Fade({ x, index, w, style, children }: { x: SharedValue<number>; index: number; w: number; style?: object; children: React.ReactNode }) {
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [(index - 1) * w, index * w, (index + 1) * w], [0, 1, 0], 'clamp'),
  }));
  return (
    <Animated.View pointerEvents="none" style={[style, st]}>
      {children}
    </Animated.View>
  );
}

/**
 * Moves a piece at its own pace while its slide is swiped: `depth` above 0 lags
 * behind the page, below 0 runs ahead of it, with a touch of tilt and shrink on
 * the way out. With `fade`, the piece also fades as one group.
 */
function Drift({
  x,
  index,
  w,
  depth,
  spin = 0,
  fade,
  touch,
  style,
  children,
}: {
  x: SharedValue<number>;
  index: number;
  w: number;
  depth: number;
  spin?: number;
  fade?: boolean;
  touch?: boolean;
  style?: object;
  children: React.ReactNode;
}) {
  const st = useAnimatedStyle(() => {
    const o = w ? (x.value - index * w) / w : 0; // -1 … 1 around this slide
    // Ease the travel so pieces start slowly and pick up speed as they leave.
    const e = Math.sign(o) * Math.pow(Math.abs(o), 1.4);
    return {
      opacity: fade ? interpolate(o, [-0.8, 0, 0.8], [0, 1, 0], 'clamp') : 1,
      transform: [
        { translateX: e * w * depth },
        { translateY: Math.abs(e) * 26 * Math.sign(depth || 1) },
        { rotate: `${e * spin}deg` },
        { scale: 1 - Math.abs(e) * 0.08 },
      ],
    };
  });
  return (
    <Animated.View pointerEvents={touch ? 'box-none' : 'none'} style={[style, st]}>
      {children}
    </Animated.View>
  );
}

/** The headline and text for every slide, stacked; the headline and the text travel at different speeds. */
function Words({ x, w }: { x: SharedValue<number>; w: number }) {
  const [heights, setHeights] = useState<number[]>([]);
  const hh = Math.max(0, ...heights);
  return (
    <View pointerEvents="none" style={{ paddingHorizontal: 24, paddingBottom: 18 }}>
      <View style={{ height: hh || undefined }}>
        {SLIDES.map((s, i) => {
          const first = t(s.title[0]);
          // Hang an opening quote mark in the margin so the letters line up.
          const quote = QUOTES.test(first) ? first[0] : '';
          return (
            <WordsBlock
              key={s.key}
              x={x}
              w={w}
              index={i}
              first={i === 0 && !hh}
              onHeight={(v) => setHeights((old) => (old[i] === v ? old : Object.assign([...old], { [i]: v })))}
              headline={
                <View>
                  {quote ? (
                    <Text style={[styles.headline, OB_FONTS.display, styles.hang, Platform.OS === 'web' && layoutRTL() && styles.hangWebRtl]} color="#fff">
                      {quote}
                    </Text>
                  ) : null}
                  <Text style={[styles.headline, OB_FONTS.display]} color="#fff">
                    {first.slice(quote.length)}
                    {'\n'}
                    {t(s.title[1])}
                  </Text>
                </View>
              }
              body={
                <Text style={[styles.body, OB_FONTS.text]} color="rgba(255,255,255,0.86)">
                  {t(s.body)}
                </Text>
              }
            />
          );
        })}
      </View>
      <View style={[styles.dots, layoutRTL() && { direction: 'ltr', justifyContent: 'flex-end' }]}>
        {SLIDES.map((s, i) => (
          <Dot key={s.key} x={x} w={w} index={i} />
        ))}
      </View>
    </View>
  );
}

function WordsBlock({
  x,
  w,
  index,
  first,
  onHeight,
  headline,
  body,
}: {
  x: SharedValue<number>;
  w: number;
  index: number;
  first: boolean;
  onHeight: (h: number) => void;
  headline: React.ReactNode;
  body: React.ReactNode;
}) {
  const head = useAnimatedStyle(() => {
    const o = w ? (x.value - index * w) / w : 0;
    return { opacity: interpolate(o, [-0.55, 0, 0.55], [0, 1, 0], 'clamp'), transform: [{ translateX: -o * w * 0.35 }] };
  });
  const text = useAnimatedStyle(() => {
    const o = w ? (x.value - index * w) / w : 0;
    return { opacity: interpolate(o, [-0.4, 0, 0.4], [0, 1, 0], 'clamp'), transform: [{ translateX: -o * w * 0.6 }] };
  });
  return (
    <View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={first ? null : { position: 'absolute', left: 0, right: 0, bottom: 0 }}>
      <Animated.View style={head}>{headline}</Animated.View>
      <Animated.View style={text}>{body}</Animated.View>
    </View>
  );
}

function Dot({ x, w, index }: { x: SharedValue<number>; w: number; index: number }) {
  const st = useAnimatedStyle(() => {
    const d = w ? Math.min(1, Math.abs(x.value / w - index)) : index ? 1 : 0;
    return { width: 6 + 16 * (1 - d), opacity: 0.4 + 0.6 * (1 - d), backgroundColor: interpolateColor(d, [0, 1], [EMBER, '#ffffff']) };
  });
  return <Animated.View style={[styles.dot, st]} />;
}

/** Full-bleed radial colour wash, brightest up and to the right. */
export function Glow({ id, colors, cy = '8%' }: { id: string; colors: readonly [string, string, string] | readonly string[]; cy?: string }) {
  const stops = easedStops(colors);
  // Sized in points from its own layout: a "100%" SVG on iOS can keep the size
  // it first had, so a title that wraps to a second line ran past the colour.
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      // The darkest colour underneath, so no frame ever shows the header uncoloured.
      style={[StyleSheet.absoluteFill, { backgroundColor: colors[colors.length - 1] }]}
      onLayout={(e) => {
        const { width: w, height: h } = e.nativeEvent.layout;
        setSize((o) => (o.w === w && o.h === h ? o : { w, h }));
      }}>
      {size.h > 0 && <GlowSvg id={id} stops={stops} cy={cy} w={size.w} h={size.h} />}
    </View>
  );
}

function GlowSvg({ id, stops, cy, w, h }: { id: string; stops: ReturnType<typeof easedStops>; cy: string; w: number; h: number }) {
  return (
    <Svg width={w} height={h} preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={`ob-${id}`} cx="70%" cy={cy} rx="95%" ry="70%" fx="70%" fy={cy}>
          {stops.map(([o, c]) => (
            <Stop key={o} offset={o} stopColor={c} />
          ))}
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#ob-${id})`} />
    </Svg>
  );
}

/**
 * A gradient with extra in-between stops on an ease-in-out curve, so the
 * colour bands melt into each other instead of meeting at visible rings.
 */
function easedStops(colors: readonly string[]): [number, string][] {
  const legs: [number, number, string, string][] = [
    [0, 0.42, colors[0], colors[1]],
    [0.42, 1, colors[1], colors[2]],
  ];
  const out: [number, string][] = [];
  for (const [from, to, a, b] of legs) {
    for (let i = out.length ? 1 : 0; i <= 6; i++) {
      const k = i / 6;
      const e = k * k * (3 - 2 * k); // smoothstep
      out.push([+(from + (to - from) * k).toFixed(3), mix(a, b, e)]);
    }
  }
  return out;
}

function mix(a: string, b: string, k: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return (
    '#' +
    pa
      .map((v, i) =>
        Math.round(v + (pb[i] - v) * k)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function Tilt({ deg, style, children }: { deg: number; style?: object; children: React.ReactNode }) {
  return <View style={[{ position: 'absolute', transform: [{ rotate: `${deg}deg` }] }, CARD_SHADOW, style]}>{children}</View>;
}

function Tick({ on, color }: { on: boolean; color: string }) {
  return (
    <View style={[styles.tick, on ? { backgroundColor: color, borderColor: color } : null]}>{on && <Icon name="checkmark" size={14} color="#fff" />}</View>
  );
}

function PlanHero({ x, w }: { x: SharedValue<number>; w: number }) {
  const rows = [
    { text: tk('Pack bag for tomorrow'), on: true },
    { text: tk('Drink 2L of water'), on: true },
    { text: tk('Clear inbox to zero'), on: true },
    { text: tk('Answer emails'), on: false },
  ];
  return (
    <View style={{ flex: 1 }}>
      <Drift x={x} index={0} w={w} depth={0.5} spin={-6} style={StyleSheet.absoluteFill}>
        <Tilt
          deg={-5}
          style={[
            styles.card,
            {
              left: 8,
              top: 6,
              width: 250,
              paddingVertical: 12,
              paddingHorizontal: 16,
            },
          ]}>
          <Text style={[styles.kicker, OB_FONTS.textBold]} color={FOREST}>
            {t('Today · {done} of {total}', {
              done: 3,
              total: 4,
            }).toUpperCase()}
          </Text>
          {rows.map((r, i) => (
            <View key={r.text} style={[styles.row, i < rows.length - 1 && styles.rowLine]}>
              <Tick on={r.on} color={FOREST} />
              <Text
                numberOfLines={1}
                style={[{ fontSize: 14, flex: 1 }, OB_FONTS.textMedium, r.on && { textDecorationLine: 'line-through' }]}
                color={r.on ? '#9A9A9A' : INK}>
                {t(r.text)}
              </Text>
            </View>
          ))}
        </Tilt>
      </Drift>
      <Drift x={x} index={0} w={w} depth={-0.35} spin={10} style={StyleSheet.absoluteFill}>
        <Tilt deg={7} style={[styles.card, styles.square, { right: 0, top: 168, backgroundColor: '#FFD43B' }]}>
          <Text style={{ fontSize: 28 }}>🔥</Text>
          <View>
            <Text style={[{ fontSize: 44, lineHeight: 46 }, OB_FONTS.display]} color={INK}>
              12
            </Text>
            <Text style={[{ fontSize: 13 }, OB_FONTS.textBold]} color={INK}>
              {t('day streak')}
            </Text>
          </View>
        </Tilt>
      </Drift>
    </View>
  );
}

const styles = StyleSheet.create({
  headline: {
    fontSize: 46,
    lineHeight: 47,
    letterSpacing: -1.6,
    fontWeight: '800',
  },
  body: { fontSize: 16, lineHeight: 22, marginTop: 10, maxWidth: 360 },
  made: { position: 'absolute', left: 24, right: 24, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6, marginTop: 16 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  actions: { marginHorizontal: 20, marginTop: 22, gap: 4 },
  btn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { height: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 15 },
  btnText: { fontSize: 17 },
  note: { fontSize: 13, textAlign: 'center' },
  // The phone mirrors `right` itself in Arabic and Urdu; the web doesn't.
  hang: { position: 'absolute', right: '100%', top: 0 },
  hangWebRtl: { right: 'auto', left: '100%' },
  btnFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: EMBER,
  },
  hint: {
    fontSize: 15,
    marginTop: 6,
    letterSpacing: 0.2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    textAlign: 'center',
    backgroundColor: 'rgba(14,24,58,0.75)',
  },
  card: { backgroundColor: '#fff', borderRadius: 22 },
  square: {
    width: 124,
    height: 124,
    padding: 14,
    justifyContent: 'space-between',
  },
  kicker: { fontSize: 12, letterSpacing: 0.6, marginBottom: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
  },
  rowLine: { borderBottomWidth: 1, borderBottomColor: '#EFEFEF' },
  tick: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: '#CFCFCF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emoji: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
