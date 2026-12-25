import { router, type Href } from 'expo-router';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { Icon, Press, Text, type IconName } from '@/components/ui';
import { GlassFill, liquidGlass } from '@/components/ui/Glass';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { radius, useTheme } from '@/theme';
import { barFold, foldBar } from '@/features/tabbar/barState';
import { dragQuickMenu, quickMenuOpen, releaseQuickMenu, showQuickMenu } from '@/features/tabbar/QuickMenu';
import { tabMenu } from '@/features/tabbar/tabMenus';
import { subscribeTour, tourStep } from '@/features/tour/tour';
import { TourSpot } from '@/features/tour/TourSpot';
import { layoutRTL, t } from '@/lib/i18n';

export const TAB_META: Record<string, { title: string; icon: IconName }> = {
  index: { title: t('Today'), icon: 'sunny-outline' },
  habits: { title: t('Habits'), icon: 'flame-outline' },
  goals: { title: t('Goals'), icon: 'flag-outline' },
  reminders: { title: t('Reminders'), icon: 'alarm-outline' },
  focus: { title: t('Focus'), icon: 'timer-outline' },
};

const LABEL = 10.5;

/**
 * A tab label that shrinks a little when a language's word is too long for the tab.
 * `room` is the tab's width with the bar unfolded (worked out, not measured, so
 * folding the bar doesn't re-measure every frame).
 */
function FitLabel({ text, color, bold, room, onHeight }: { text: string; color: string; bold: boolean; room: number; onHeight?: (h: number) => void }) {
  const [natural, setNatural] = useState(0);
  // Padding (2 each side) and a little slack for rounding.
  const fit = room - 6;
  const size = room && natural > fit ? Math.max(8.5, (LABEL * fit) / natural) : LABEL;
  const style = { fontSize: LABEL, fontWeight: '600' } as const;
  return (
    <View style={styles.label}>
      {/* Measured at full size (bold, the wider weight) without a width limit. */}
      <View pointerEvents="none" style={styles.measure} aria-hidden>
        <Text
          style={style}
          onLayout={(e) => {
            setNatural(e.nativeEvent.layout.width);
            onHeight?.(e.nativeEvent.layout.height);
          }}>
          {text}
        </Text>
      </View>
      <Text numberOfLines={1} color={color} style={{ fontSize: size, fontWeight: bold ? '600' : '400', textAlign: 'center' }}>
        {text}
      </Text>
    </View>
  );
}

/**
 * A tab's icon. When the tab is picked it moves once: the Reminders bell swings
 * like it's ringing, the others give a small hop. Never on first show.
 */
function TabIcon({ name, icon, focused, color }: { name: string; icon: IconName; focused: boolean; color: string }) {
  const [v] = useState(() => new Animated.Value(0));
  const was = useRef(focused);
  const ring = name === 'reminders';
  useEffect(() => {
    const before = was.current;
    was.current = focused;
    if (!focused || before) return;
    v.setValue(0);
    // Start once the frame that shows the new screen is out, so a screen opening
    // for the first time can't swallow the move.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => Animated.timing(v, { toValue: 1, duration: ring ? 700 : 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start());
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [focused, ring, v]);
  const transform = ring
    ? [
        // Swing from the top, like a bell on its hook.
        { translateY: -8 },
        {
          rotate: v.interpolate({
            inputRange: [0, 0.15, 0.3, 0.45, 0.6, 0.75, 1],
            outputRange: ['0deg', '22deg', '-18deg', '12deg', '-8deg', '4deg', '0deg'],
          }),
        },
        { translateY: 8 },
      ]
    : [
        { translateY: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, -5, 1, 0] }) },
        { scale: v.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [1, 1.12, 0.96, 1] }) },
      ];
  return (
    <Animated.View style={{ transform }}>
      <Icon name={icon} size={22} color={color} />
    </Animated.View>
  );
}

const FULL_H = 76;
const FOLD_H = 54;
const FOLD_ITEM = 50;
const PILL_W = 46;
const PILL_H = 34;
/** Tabs to get ready in the background after launch, so opening one the first time is instant. */
const PRELOAD: Href[] = ['/habits', '/goals', '/reminders', '/focus', '/'];

/**
 * Floating, pill-shaped tab bar. Folds into a small icons-only pill while you
 * scroll down a list (see `barFold`) and opens back up when you scroll up.
 * Press and hold a tab to jump straight to a view inside it.
 */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, dark } = useTheme();
  const tabBottom = useTabBarBottom();
  const { width: screenW } = useWindowDimensions();
  const active = c.accentInk;
  const visible = state.routes.map((r, i) => ({ r, i })).filter(({ r }) => TAB_META[r.name]);
  const n = visible.length;
  const currentName = state.routes[state.index]?.name ?? '';
  const ownerName = currentName;
  const at = visible.findIndex(({ r }) => r.name === ownerName);
  // Worked out rather than measured, so the folding animation runs without layout passes.
  const fullW = Math.min(screenW - 32, 520);
  const foldW = n * FOLD_ITEM + 10;
  const roomFull = (fullW - 10) / Math.max(1, n);
  const [labelH, setLabelH] = useState(13);

  // Right-to-left: the tabs run the other way. Web keeps `left` as is, so count from the
  // other end; native swaps `left` for `right` but not translateX, so slide the other way.
  const rtl = layoutRTL();
  const slotOf = (k: number) => (rtl && Platform.OS === 'web' ? n - 1 - Math.max(0, k) : Math.max(0, k));
  const sign = rtl && Platform.OS !== 'web' ? -1 : 1;

  // A single highlight that slides between tabs, stretching like a drop of liquid as it goes.
  const slot = useSharedValue(slotOf(at));
  const stretch = useSharedValue(1);
  const placed = useRef(false);
  const target = slotOf(at);
  useEffect(() => {
    if (!placed.current) {
      slot.value = target;
      placed.current = true;
      return;
    }
    slot.value = withSpring(target, { damping: 17, stiffness: 190, mass: 0.9 });
    stretch.value = withSequence(withTiming(1.6, { duration: 110 }), withSpring(1, { damping: 7, stiffness: 160 }));
  }, [target, slot, stretch]);

  // A new tab always shows the full bar.
  useEffect(() => {
    foldBar(false);
  }, [state.index]);
  // So does the app tour, which points at the tabs.
  useEffect(() => subscribeTour(() => tourStep() >= 0 && foldBar(false)), []);

  // Get the other tabs ready once the app has settled, one at a time.
  useEffect(() => {
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];
    // After the opening animation, a little apart, so launch stays smooth.
    PRELOAD.forEach((href, k) => {
      timers.push(
        setTimeout(() => {
          if (cancelled) return;
          try {
            router.prefetch(href);
          } catch {
            // Only a speed-up: if it can't, the tab loads when opened.
          }
        }, 1800 + k * 400),
      );
    });
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, []);

  const barStyle = useAnimatedStyle(() => {
    const f = Math.min(1, Math.max(0, barFold.value));
    return {
      width: fullW + (foldW - fullW) * f,
      height: FULL_H + (FOLD_H - FULL_H) * f,
    };
  });
  const sliderStyle = useAnimatedStyle(() => {
    const f = Math.min(1, Math.max(0, barFold.value));
    const w = fullW + (foldW - fullW) * f;
    const h = FULL_H + (FOLD_H - FULL_H) * f;
    const itemW = (w - 10) / Math.max(1, n);
    return {
      top: (h - 2 - PILL_H - (3 + labelH) * (1 - f)) / 2,
      transform: [
        { translateX: sign * (4 + slot.value * itemW + (itemW - PILL_W) / 2) },
        { scaleX: stretch.value },
        { scaleY: interpolate(stretch.value, [1, 1.6], [1, 0.82]) },
      ],
    };
  });
  const labelStyle = useAnimatedStyle(() => {
    const f = Math.min(1, Math.max(0, barFold.value));
    return {
      height: labelH * (1 - f),
      marginTop: 3 * (1 - f),
      opacity: interpolate(f, [0, 0.45], [1, 0], 'clamp'),
      transform: [{ scale: interpolate(f, [0, 1], [1, 0.7]) }],
    };
  });

  // Out of the way while typing, so the field you're in stays in view.
  const typing = useKeyboardVisible();
  if (typing) return null;

  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: tabBottom }]}>
      {/* The app tour lights up the whole bar to show off holding a tab. */}
      <TourSpot id="tabs.bar">
      <Reanimated.View style={[styles.bar, liquidGlass ? styles.barGlass : { borderColor: c.border }, { boxShadow: `0px 10px 30px ${c.shadow}` }, barStyle]}>
        {/* iOS 26+: Apple's Liquid Glass. Before that (and Android/web): frosted blur behind a translucent tint. */}
        <GlassFill radius={radius.pill} fallbackColor={c.tabBar} />
        {/* The selected tab's drop: a bright glassy bead on Liquid Glass, the app colour wash otherwise. */}
        {at >= 0 && (
          <Reanimated.View
            pointerEvents="none"
            style={[styles.slider, liquidGlass ? { backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.62)', boxShadow: `0px 2px 8px ${dark ? 'rgba(0,0,0,0.25)' : 'rgba(0,0,0,0.08)'}` } : { backgroundColor: c.accentSoft }, sliderStyle]}
          />
        )}
        {state.routes.map((route, i) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const focused = route.name === ownerName;
          const open = () => {
            if (state.index === i) return;
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!e.defaultPrevented) navigateToTab(route.key);
          };
          const onPress = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (state.index !== i && !e.defaultPrevented) navigateToTab(route.key);
          };
          const onLongPress = () => {
            const menu = tabMenu(route.name, open);
            if (!menu.items.length) return onPress();
            // The held tab's middle, worked out from the bar's current size.
            const f = Math.min(1, Math.max(0, barFold.value));
            const w = fullW + (foldW - fullW) * f;
            const itemW = (w - 10) / n;
            const k = visible.findIndex((v) => v.i === i);
            const fromLeft = rtl ? n - 1 - k : k;
            showQuickMenu({ ...menu, anchorX: (screenW - w) / 2 + 5 + fromLeft * itemW + itemW / 2, bottom: tabBottom + FULL_H + (FOLD_H - FULL_H) * f + 10 });
          };
          return (
            <Press
              key={route.key}
              onPress={focused ? onLongPress : onPress}
              onLongPress={onLongPress}
              delayLongPress={320}
              onPressMove={(e) => quickMenuOpen() && dragQuickMenu(e.nativeEvent.pageX, e.nativeEvent.pageY)}
              onTouchEnd={() => quickMenuOpen() && releaseQuickMenu()}
              onTouchCancel={() => quickMenuOpen() && releaseQuickMenu()}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={t(meta.title)}
              accessibilityHint={t('Press and hold for shortcuts')}
              style={styles.item}>
              <View style={styles.iconPill}>
                <TabIcon name={route.name} icon={meta.icon} focused={focused} color={focused ? active : c.textMuted} />
              </View>
              <Reanimated.View style={[styles.labelBox, labelStyle]}>
                <FitLabel text={t(meta.title)} color={focused ? active : c.textMuted} bold={focused} room={roomFull} onHeight={i === visible[0]?.i ? setLabelH : undefined} />
              </Reanimated.View>
            </Press>
          );
        })}
      </Reanimated.View>
      </TourSpot>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    height: FULL_H,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  // Liquid Glass draws its own lit edge, so no hairline border (kept transparent so sizes don't shift).
  barGlass: { borderColor: 'transparent' },
  item: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center', height: '100%' },
  labelBox: { alignSelf: 'stretch', overflow: 'hidden' },
  slider: { position: 'absolute', left: 0, width: PILL_W, height: PILL_H, borderRadius: PILL_H / 2 },
  // overflow hidden: the wide measuring box inside must never widen the page.
  label: { alignSelf: 'stretch', paddingHorizontal: 2, alignItems: 'center', overflow: 'hidden' },
  measure: { position: 'absolute', top: 0, left: 0, width: 400, opacity: 0, alignItems: 'flex-start' },
  iconPill: { width: 46, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
