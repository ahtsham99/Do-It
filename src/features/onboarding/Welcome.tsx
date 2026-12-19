import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View, useWindowDimensions, type AccessibilityActionEvent } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  interpolateColor,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon, Press, Text, tap } from '@/components/ui';
import { useTopInset } from '@/hooks/useTopInset';
import { t, tk } from '@/lib/i18n';

import { OB_FONTS } from './fonts';
import { EMBER, PromiseFlame } from './PromiseFlame';
import { StreakRoad } from './StreakRoad';

/** Each slide has its own colour: light centre, strong middle, deep edge. */
const SLIDES = [
  {
    key: 'plan',
    glow: ['#3FD68A', '#14965A', '#0B3D2A'],
    title: [tk('Remember it.'), tk('Start it.')],
    body: tk('Things you put off get forgotten. Do It keeps them in front of you until they’re done.'),
  },
  {
    key: 'streak',
    glow: ['#2C3F78', '#17224A', '#0A0F22'],
    title: [tk('Small steps.'), tk('Big streaks.')],
    body: tk('Around day 66, it becomes a habit. Miss a day? That’s fine. Just never miss two in a row.'),
  },
  {
    key: 'promise',
    glow: ['#5A2A1E', '#231A3C', '#0A0F22'],
    title: [tk('“I’ll stop putting'), tk('things off.”')],
    body: tk('Make the promise to yourself. Do It will nudge you and count every day you keep it.'),
  },
] as const;

const INK = '#111111';
const CARD_SHADOW = { boxShadow: '0px 14px 32px rgba(0,0,0,0.28)' } as const;
/** How long the flame must be held to make the promise. */
const HOLD_MS = 1300;
/** How long the fire plays before setup starts. */
const FIRE_MS = 1700;

/**
 * First thing a new person sees: three slides that move together as you swipe,
 * every piece drifting at its own speed. The plan, the streak road from Day 1
 * to Day 100, and finally a promise made by holding the flame until it catches.
 */
export function Welcome({ onStart, onRestore, restoring }: { onStart: () => void; onRestore: () => void; restoring: boolean }) {
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const { width: winW } = useWindowDimensions();
  const [width, setWidth] = useState(0);
  const w = width || winW;
  const [page, setPage] = useState(0);
  const reduce = useReducedMotion();
  const scroller = useAnimatedRef<Animated.ScrollView>();

  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => (x.value = e.contentOffset.x),
  });
  useAnimatedReaction(
    () => (w ? Math.max(0, Math.min(SLIDES.length - 1, Math.round(x.value / w))) : 0),
    (p, prev) => {
      if (p !== prev) scheduleOnRN(setPage, p);
    },
  );

  // The promise: `hold` fills while pressed, `lit` plays the fire once it's made.
  const hold = useSharedValue(0);
  const lit = useSharedValue(0);
  const done = useRef(false);
  const [promised, setPromised] = useState(false);

  const finish = useCallback(() => {
    if (done.current) return;
    done.current = true;
    setPromised(true);
    tap('success');
    lit.set(withTiming(1, {
      duration: reduce ? 1 : 900,
      easing: Easing.out(Easing.cubic),
    }));
    setTimeout(onStart, reduce ? 300 : FIRE_MS);
  }, [lit, onStart, reduce]);

  const startHold = useCallback(() => {
    if (done.current) return;
    tap('light');
    cancelAnimation(hold);
    hold.set(
      withTiming(1, { duration: HOLD_MS * (1 - hold.get()), easing: Easing.linear }, (ok) => {
        if (ok) scheduleOnRN(finish);
      }),
    );
  }, [hold, finish]);

  const endHold = useCallback(() => {
    if (done.current) return;
    cancelAnimation(hold);
    hold.set(withTiming(0, { duration: 350, easing: Easing.out(Easing.quad) }));
  }, [hold]);

  // A soft buzz as the fire climbs, quicker towards the top.
  useAnimatedReaction(
    () => Math.floor(hold.value * 6),
    (n, prev) => {
      if (prev !== null && n > prev && n < 6) scheduleOnRN(tap, 'light');
    },
  );

  const onA11y = useCallback((e: AccessibilityActionEvent) => e.nativeEvent.actionName === 'activate' && finish(), [finish]);

  const next = () => scroller.current?.scrollTo({ x: (page + 1) * w, animated: true });

  const base = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(
      x.value,
      SLIDES.map((_, i) => i * w),
      SLIDES.map((s) => s.glow[2]),
    ),
  }));
  const warm = useAnimatedStyle(() => ({ opacity: lit.value }));

  const last = page === SLIDES.length - 1;

  return (
    <Animated.View style={[{ flex: 1 }, base]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {SLIDES.map((s, i) => (
        <Fade key={s.key} x={x} index={i} w={w} style={StyleSheet.absoluteFill}>
          <Glow id={s.key} colors={s.glow} />
        </Fade>
      ))}
      {/* The whole screen warms up when the flame catches. */}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, warm]}>
        <Glow id="fire" colors={['#FFB347', '#E8461C', '#3A0D06']} cy="52%" />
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
        style={StyleSheet.absoluteFill}>
        <View
          style={{
            width: w,
            paddingTop: top + 28,
            paddingHorizontal: 24,
            height: 420 + top,
          }}>
          <PlanHero x={x} w={w} />
        </View>
        <View style={{ width: w, paddingTop: top + 20, paddingHorizontal: 24 }}>
          <Drift x={x} index={1} w={w} depth={0.3}>
            <StreakRoad width={w - 48} height={380} active={page === 1} reduce={reduce} />
          </Drift>
        </View>
        <View style={{ width: w, paddingTop: top + 34, alignItems: 'center' }}>
          <Drift x={x} index={2} w={w} depth={0.45}>
            <Pressable
              onPressIn={startHold}
              onPressOut={endHold}
              accessibilityRole="button"
              accessibilityLabel={t('Hold the flame to promise')}
              accessibilityActions={[{ name: 'activate' }]}
              onAccessibilityAction={onA11y}
              style={{ alignItems: 'center' }}>
              <PromiseFlame size={112} hold={hold} lit={lit} reduce={reduce} />
              <Text style={[styles.hint, OB_FONTS.textBold]} color="rgba(255,255,255,0.8)">
                {t('Hold the flame to promise')}
              </Text>
            </Pressable>
          </Drift>
        </View>
      </Animated.ScrollView>

      <View pointerEvents="none" style={{ flex: 1 }} />
      <Words x={x} w={w} />

      <View style={[styles.sheet, { marginBottom: Math.max(insets.bottom, 12) }]}>
        {last ? (
          <HoldButton hold={hold} onPressIn={startHold} onPressOut={endHold} onA11y={onA11y} />
        ) : (
          <Press onPress={next} accessibilityRole="button" style={[styles.btn, { backgroundColor: INK }]}>
            <Text style={[styles.btnText, OB_FONTS.textBold]} color="#fff">
              {page === 0 ? t('Get started') : t('Continue')}
            </Text>
          </Press>
        )}
        <Press onPress={onRestore} disabled={restoring} accessibilityRole="button" style={[styles.btn, styles.btnOutline]}>
          {restoring ? (
            <ActivityIndicator color={INK} />
          ) : (
            <Text style={[styles.btnText, OB_FONTS.textMedium]} color={INK}>
              {t('Restore from a backup')}
            </Text>
          )}
        </Press>
        <Text style={[styles.note, OB_FONTS.text]} color="#8A8A8A">
          {t('No account. Everything stays on this phone.')}
        </Text>
      </View>
    </Animated.View>
  );
}

/** The main button on the last slide: hold it (or the flame) and it fills with fire. */
function HoldButton({
  hold,
  onPressIn,
  onPressOut,
  onA11y,
}: {
  hold: SharedValue<number>;
  onPressIn: () => void;
  onPressOut: () => void;
  onA11y: (e: AccessibilityActionEvent) => void;
}) {
  const fill = useAnimatedStyle(() => ({ width: `${hold.value * 100}%` }));
  return (
    <Pressable
      onPressIn={onPressIn}
      onPressOut={onPressOut}
      accessibilityRole="button"
      accessibilityLabel={t('Hold to promise')}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={onA11y}
      style={[styles.btn, { backgroundColor: INK, overflow: 'hidden' }]}>
      <Animated.View style={[styles.btnFill, fill]} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="flame" size={18} color="#fff" />
        <Text style={[styles.btnText, OB_FONTS.textBold]} color="#fff">
          {t('Hold to promise')}
        </Text>
      </View>
    </Pressable>
  );
}

/** Fades a layer in as its slide arrives and out as it leaves. */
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
 * behind the page, below 0 runs ahead of it. It also fades and tilts a touch on
 * the way out, so each slide comes apart smoothly instead of sliding as a block.
 */
function Drift({
  x,
  index,
  w,
  depth,
  spin = 0,
  style,
  children,
}: {
  x: SharedValue<number>;
  index: number;
  w: number;
  depth: number;
  spin?: number;
  style?: object;
  children: React.ReactNode;
}) {
  const st = useAnimatedStyle(() => {
    const o = w ? (x.value - index * w) / w : 0; // -1 … 1 around this slide
    return {
      opacity: interpolate(o, [-0.85, 0, 0.85], [0, 1, 0], 'clamp'),
      transform: [
        { translateX: o * w * depth },
        { translateY: Math.abs(o) * 30 * Math.sign(depth || 1) },
        { rotate: `${o * spin}deg` },
        { scale: 1 - Math.abs(o) * 0.08 },
      ],
    };
  });
  return <Animated.View style={[style, st]}>{children}</Animated.View>;
}

/** The headline and text for every slide, stacked, each sliding and fading with the swipe. */
function Words({ x, w }: { x: SharedValue<number>; w: number }) {
  const [heights, setHeights] = useState<number[]>([]);
  const h = Math.max(0, ...heights);
  return (
    <View pointerEvents="none" style={{ paddingHorizontal: 24, paddingBottom: 18 }}>
      <View style={{ height: h || undefined }}>
        {SLIDES.map((s, i) => (
          <WordsBlock
            key={s.key}
            x={x}
            w={w}
            index={i}
            first={i === 0 && !h}
            onHeight={(v) => setHeights((old) => (old[i] === v ? old : Object.assign([...old], { [i]: v })))}>
            <Text style={[styles.headline, OB_FONTS.display]} color="#fff">
              {t(s.title[0])}
              {'\n'}
              {t(s.title[1])}
            </Text>
            <Text style={[styles.body, OB_FONTS.text]} color="rgba(255,255,255,0.86)">
              {t(s.body)}
            </Text>
          </WordsBlock>
        ))}
      </View>
      <View style={styles.dots}>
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
  children,
}: {
  x: SharedValue<number>;
  w: number;
  index: number;
  first: boolean;
  onHeight: (h: number) => void;
  children: React.ReactNode;
}) {
  const st = useAnimatedStyle(() => {
    const o = w ? (x.value - index * w) / w : 0;
    return {
      opacity: interpolate(o, [-0.6, 0, 0.6], [0, 1, 0], 'clamp'),
      transform: [{ translateX: -o * w * 0.45 }],
    };
  });
  return (
    <Animated.View onLayout={(e) => onHeight(e.nativeEvent.layout.height)} style={[first ? null : { position: 'absolute', left: 0, right: 0, bottom: 0 }, st]}>
      {children}
    </Animated.View>
  );
}

function Dot({ x, w, index }: { x: SharedValue<number>; w: number; index: number }) {
  const st = useAnimatedStyle(() => {
    const d = w ? Math.min(1, Math.abs(x.value / w - index)) : index ? 1 : 0;
    return { width: 6 + 16 * (1 - d), opacity: 0.4 + 0.6 * (1 - d) };
  });
  return <Animated.View style={[styles.dot, st]} />;
}

/** Full-bleed radial colour wash, brightest up and to the right. */
export function Glow({ id, colors, cy = '8%' }: { id: string; colors: readonly [string, string, string] | readonly string[]; cy?: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={`ob-${id}`} cx="70%" cy={cy} rx="95%" ry="70%" fx="70%" fy={cy}>
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="0.42" stopColor={colors[1]} />
          <Stop offset="1" stopColor={colors[2]} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#ob-${id})`} />
    </Svg>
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
    { text: tk('Call someone you love'), on: false },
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
          <Text style={[styles.kicker, OB_FONTS.textBold]} color="#14965A">
            {t('Today · {done} of {total}', {
              done: 3,
              total: 4,
            }).toUpperCase()}
          </Text>
          {rows.map((r, i) => (
            <View key={r.text} style={[styles.row, i < rows.length - 1 && styles.rowLine]}>
              <Tick on={r.on} color="#14965A" />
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
      <Drift x={x} index={0} w={w} depth={0.2} spin={-4} style={StyleSheet.absoluteFill}>
        <Tilt
          deg={-3}
          style={[
            styles.card,
            {
              left: 20,
              top: 226,
              backgroundColor: INK,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              paddingVertical: 12,
              paddingHorizontal: 14,
            },
          ]}>
          <Ring size={40} progress={0.65} color="#3FD68A" />
          <View>
            <Text style={[{ fontSize: 22, lineHeight: 24 }, OB_FONTS.display]} color="#fff">
              18:42
            </Text>
            <Text style={[{ fontSize: 12 }, OB_FONTS.textMedium]} color="rgba(255,255,255,0.7)">
              {t('Focus')}
            </Text>
          </View>
        </Tilt>
      </Drift>
    </View>
  );
}

function Ring({ size, progress, color, stroke = 5 }: { size: number; progress: number; color: string; stroke?: number }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.16)" strokeWidth={stroke} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${len} ${len}`}
        strokeDashoffset={len * (1 - progress)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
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
  dots: { flexDirection: 'row', gap: 6, marginTop: 16 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  sheet: {
    marginHorizontal: 12,
    backgroundColor: '#fff',
    borderRadius: 32,
    padding: 18,
    paddingBottom: 14,
    gap: 10,
  },
  btn: {
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnOutline: { borderWidth: 1.5, borderColor: '#E2E2E2' },
  btnText: { fontSize: 17 },
  note: { fontSize: 12, textAlign: 'center', marginTop: 2 },
  btnFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: EMBER,
  },
  hint: { fontSize: 14, marginTop: 6, letterSpacing: 0.2 },
  card: { backgroundColor: '#fff', borderRadius: 22 },
  square: {
    width: 124,
    height: 124,
    padding: 14,
    justifyContent: 'space-between',
  },
  kicker: { fontSize: 11, letterSpacing: 0.6, marginBottom: 2 },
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
