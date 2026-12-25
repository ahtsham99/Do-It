import { router } from 'expo-router';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Path, Rect as SvgRect } from 'react-native-svg';

import { Icon, Press, Text } from '@/components/ui';
import { TAB_META } from '@/components/TabBar';
import { screenLeft, t } from '@/lib/i18n';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { TAB_BAR_SPACE, cardShadow, radius, space, useTheme } from '@/theme';

import { TOUR_STEPS, declineTour, endTour, goToStep, measureSpot, startTour, subscribeTour, tourOffered, tourStep, type Rect } from './tour';

const PAD = 6;
const GAP = 12;
/** How long to look for a step's control after switching tab before skipping it. */
const LOOK_FOR = 1400;

/** A rounded rectangle, for the hole in the dim layer. */
function roundRect({ x, y, w, h }: Rect, r: number) {
  return `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
}

/**
 * The app tour: dims everything, lights up one control, and explains it in a
 * small card with Skip and Next. Moves between tabs on its own.
 */
export function TourHost() {
  const offered = useSyncExternalStore(subscribeTour, tourOffered, tourOffered);
  return (
    <>
      <TourOffer open={offered} />
      <TourSteps />
    </>
  );
}

/**
 * Asked once after setup, before any tour: "Want a quick tour?" The tour only
 * starts on "Yes, show me"; "Not now" leaves it in Settings.
 */
function TourOffer({ open }: { open: boolean }) {
  const { c, dark } = useTheme();
  const bottom = useTabBarBottom();
  const [fade] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(false);
  // Stays drawn while it fades out.
  if (open && !shown) setShown(true);

  useEffect(() => {
    if (open) {
      fade.setValue(0);
      Animated.spring(fade, { toValue: 1, damping: 16, stiffness: 160, useNativeDriver: true }).start();
      AccessibilityInfo.announceForAccessibility?.(t('Want a quick tour?'));
    } else {
      Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => setShown(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open && !shown) return null;
  const tabs = Object.values(TAB_META);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 1001, elevation: 1001, justifyContent: 'flex-end' }]} accessibilityViewIsModal pointerEvents={open ? 'auto' : 'none'}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: dark ? 'rgba(0,0,0,0.6)' : 'rgba(12,14,20,0.5)' }]} onPress={declineTour} accessibilityLabel={t('Not now')} />
      <View style={{ paddingHorizontal: space.md }} pointerEvents="box-none">
      <Animated.View
        style={[
          styles.offer,
          { backgroundColor: c.surface, borderColor: c.border, marginBottom: Math.max(bottom, space.md) + space.md },
          cardShadow(c),
          { transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] },
        ]}>
        {/* A tiny tab bar with one tab lit up, like the tour will do. */}
        <View style={[styles.miniBar, { backgroundColor: c.surfaceAlt }]}>
          {tabs.map((m, i) => (
            <View key={m.icon} style={[styles.miniTab, i === 0 && { borderColor: c.accent, borderWidth: 2, backgroundColor: c.surface }]}>
              <Icon name={m.icon} size={20} color={i === 0 ? c.accentInk : c.textMuted} />
            </View>
          ))}
        </View>
        <Text style={styles.offerTitle} accessibilityRole="header">
          {t('Want a quick tour?')}
        </Text>
        <Text tone="muted" style={styles.offerBody}>
          {t('30 seconds to see where everything is, so you can get straight to work.')}
        </Text>
        <Press onPress={startTour} accessibilityRole="button" style={[styles.offerBtn, { backgroundColor: c.accent }]}>
          <Text style={{ fontSize: 17, fontWeight: '700' }} color={c.accentText}>
            {t('Yes, show me')}
          </Text>
        </Press>
        <Press onPress={declineTour} accessibilityRole="button" style={[styles.offerBtn, { backgroundColor: c.surfaceAlt }]}>
          <Text style={{ fontSize: 17, fontWeight: '600' }}>{t('Not now')}</Text>
        </Press>
        <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>
          {t('You can take it any time from Settings.')}
        </Text>
      </Animated.View>
      </View>
    </Animated.View>
  );
}

function TourSteps() {
  const step = useSyncExternalStore(subscribeTour, tourStep, tourStep);
  const { c, dark } = useTheme();
  const { width, height } = useWindowDimensions();
  // Anything lower than this is hidden behind the tab bar. (The + buttons sit just on its edge.)
  const tabBarTop = height - TAB_BAR_SPACE - useTabBarBottom() + 12;
  const [hole, setHole] = useState<Rect | null>(null);
  const [shown, setShown] = useState(-1);
  const [fade] = useState(() => new Animated.Value(0));
  const [rise] = useState(() => new Animated.Value(0));
  const seq = useRef(0);

  // For each step: go to its tab, wait for its control to show up, then light it up.
  useEffect(() => {
    const my = ++seq.current;
    if (step < 0) {
      Animated.timing(fade, { toValue: 0, duration: 160, useNativeDriver: true }).start(() => {
        if (seq.current === my) {
          setHole(null);
          setShown(-1);
        }
      });
      return;
    }
    const s = TOUR_STEPS[step];
    Animated.timing(fade, { toValue: shown < 0 ? 0.001 : 0.35, duration: 120, useNativeDriver: true }).start();
    router.navigate(s.route);
    const began = Date.now();
    let timer: ReturnType<typeof setTimeout>;
    const look = async () => {
      // Let the tab switch and settle first.
      const r = Date.now() - began > 260 ? await measureSpot(s.spot) : null;
      if (seq.current !== my) return;
      // Only light up a control that's fully in view: not cut off at the top, the sides, or behind the tab bar.
      const onScreen = r && r.y >= 0 && r.y + r.h <= (s.low ? height : tabBarTop) && r.x >= 0 && r.x + r.w <= width;
      if (onScreen) {
        setHole({ x: r.x - PAD, y: r.y - PAD, w: r.w + PAD * 2, h: r.h + PAD * 2 });
        setShown(step);
        rise.setValue(0);
        Animated.parallel([
          Animated.timing(fade, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(rise, { toValue: 1, damping: 14, stiffness: 170, useNativeDriver: true }),
        ]).start();
        AccessibilityInfo.announceForAccessibility?.(`${t(s.title)}. ${t(s.body)}`);
      } else if (Date.now() - began > LOOK_FOR) {
        // Not here (e.g. no habits yet): on to the next one.
        goToStep(step + 1 < TOUR_STEPS.length ? step + 1 : -1);
      } else timer = setTimeout(look, 90);
    };
    timer = setTimeout(look, 90);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step < 0 && shown < 0) return null;

  // Steps the user will actually see: count from the current one.
  const total = TOUR_STEPS.length;
  const current = shown >= 0 ? shown : Math.max(0, step);
  const s = TOUR_STEPS[current];
  const last = current === total - 1;
  const next = () => goToStep(last ? -1 : current + 1);
  const back = () => current > 0 && goToStep(current - 1);

  // Round controls (the + button, the habit ring) get a round spotlight.
  const r = hole ? (Math.abs(hole.w - hole.h) < 4 ? hole.h / 2 : Math.min(radius.lg, hole.h / 2)) : 0;
  const below = hole ? hole.y + hole.h / 2 < height * 0.55 : true;
  const cardW = Math.min(width - space.lg * 2, 380);
  const cardLeft = hole ? Math.max(space.lg, Math.min(width - space.lg - cardW, hole.x + hole.w / 2 - cardW / 2)) : (width - cardW) / 2;
  const place = hole ? (below ? { top: hole.y + hole.h + GAP } : { bottom: height - hole.y + GAP }) : { top: height * 0.4 };

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade, zIndex: 1000, elevation: 1000 }]} accessibilityViewIsModal>
      {/* Swallows taps: the tour moves on with its own buttons. */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => {}} accessible={false}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          {hole ? (
            <>
              <Path d={`M0 0H${width}V${height}H0Z ${roundRect(hole, r)}`} fill={dark ? 'rgba(0,0,0,0.74)' : 'rgba(12,14,20,0.68)'} fillRule="evenodd" />
              <SvgRect x={hole.x - 1} y={hole.y - 1} width={hole.w + 2} height={hole.h + 2} rx={r + 1} fill="none" stroke={c.accent} strokeWidth={2.5} />
            </>
          ) : (
            <SvgRect x={0} y={0} width={width} height={height} fill={dark ? 'rgba(0,0,0,0.74)' : 'rgba(12,14,20,0.68)'} />
          )}
        </Svg>
      </Pressable>

      {hole && (
        <Animated.View
          style={[
            styles.card,
            place,
            screenLeft(cardLeft),
            { width: cardW, backgroundColor: c.surface, borderColor: c.border },
            cardShadow(c),
            { opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [below ? -8 : 8, 0] }) }] },
          ]}>
          <View style={styles.head}>
            <Text variant="bodyStrong" style={{ flex: 1, fontWeight: '700' }} accessibilityRole="header">
              {t(s.title)}
            </Text>
          </View>
          <Text variant="small" tone="muted" style={{ lineHeight: 19 }}>
            {t(s.body)}
          </Text>
          <View style={styles.dots}>
            {TOUR_STEPS.map((_, i) => (
              <View key={i} style={[styles.dot, { backgroundColor: i === current ? c.accent : c.outline, width: i === current ? 14 : 5 }]} />
            ))}
          </View>
          <View style={styles.actions}>
            <Press onPress={endTour} hitSlop={10} accessibilityRole="button" style={{ paddingVertical: 6 }}>
              <Text variant="small" tone="muted" style={{ fontWeight: '600' }}>
                {t('Skip tour')}
              </Text>
            </Press>
            <View style={{ flex: 1 }} />
            {current > 0 && (
              <Press onPress={back} hitSlop={6} accessibilityRole="button" style={[styles.btn, { backgroundColor: c.surfaceAlt }]}>
                <Text variant="small" style={{ fontWeight: '600' }}>
                  {t('Back')}
                </Text>
              </Press>
            )}
            <Press onPress={next} hitSlop={6} accessibilityRole="button" style={[styles.btn, { backgroundColor: c.accent }]}>
              <Text variant="small" color={c.accentText} style={{ fontWeight: '700' }}>
                {last ? t('Got it') : t('Next')}
              </Text>
            </Press>
          </View>
        </Animated.View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { position: 'absolute', borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.md, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dots: { flexDirection: 'row', gap: 4, marginTop: 4 },
  dot: { height: 5, borderRadius: 3 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 4 },
  offer: { borderRadius: 28, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: 10, width: '100%', maxWidth: 440, alignSelf: 'center' },
  miniBar: { flexDirection: 'row', justifyContent: 'space-between', borderRadius: 18, padding: 6, marginBottom: 6 },
  miniTab: { width: 44, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', borderColor: 'transparent', borderWidth: 2 },
  offerTitle: { fontSize: 26, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6, marginTop: 4 },
  offerBody: { fontSize: 15, lineHeight: 21, marginBottom: 6 },
  offerBtn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  btn: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
