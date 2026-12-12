import { BlurView } from 'expo-blur';
import type { BottomTabBarProps } from 'expo-router/tabs';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { Icon, Press, Text, type IconName } from '@/components/ui';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { radius, useTheme } from '@/theme';
import { layoutRTL, t } from '@/lib/i18n';

export const TAB_META: Record<string, { title: string; icon: IconName }> = {
  index: { title: t('Today'), icon: 'sunny-outline' },
  habits: { title: t('Habits'), icon: 'flame-outline' },
  goals: { title: t('Goals'), icon: 'flag-outline' },
  reminders: { title: t('Reminders'), icon: 'alarm-outline' },
  focus: { title: t('Focus'), icon: 'timer-outline' },
};

/** Screens that aren't in the bar light up the tab they belong to. */
const TAB_OF: Record<string, string> = { countdowns: 'goals' };

const LABEL = 10.5;

/** A tab label that shrinks a little when a language's word is too long for the tab. */
function FitLabel({ text, color, bold }: { text: string; color: string; bold: boolean }) {
  const [room, setRoom] = useState(0);
  const [natural, setNatural] = useState(0);
  // Padding (2 each side) and a little slack for rounding.
  const fit = room - 6;
  const size = room && natural > fit ? Math.max(8.5, (LABEL * fit) / natural) : LABEL;
  const style = { fontSize: LABEL, fontWeight: '600' } as const;
  return (
    <View style={styles.label} onLayout={(e) => setRoom(e.nativeEvent.layout.width)}>
      {/* Measured at full size (bold, the wider weight) without a width limit. */}
      <View pointerEvents="none" style={styles.measure} aria-hidden>
        <Text style={style} onLayout={(e) => setNatural(e.nativeEvent.layout.width)}>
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
    Animated.timing(v, { toValue: 1, duration: ring ? 700 : 380, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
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

/** Floating, pill-shaped tab bar. */
export function TabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, dark } = useTheme();
  const tabBottom = useTabBarBottom();
  const active = c.accent;
  // A single highlight that slides between tabs.
  const visible = state.routes.map((r, i) => ({ r, i })).filter(({ r }) => TAB_META[r.name]);
  const currentName = state.routes[state.index]?.name ?? '';
  const ownerName = TAB_OF[currentName] ?? currentName;
  const at = visible.findIndex(({ r }) => r.name === ownerName);
  const [barW, setBarW] = useState(0);
  const [pillY, setPillY] = useState(12);
  const [x] = useState(() => new Animated.Value(0));
  // 1 at rest; goes up while the highlight travels, so it stretches like a drop of liquid.
  const [stretch] = useState(() => new Animated.Value(1));
  const itemW = barW ? (barW - 2 - 8) / visible.length : 0;
  // Right-to-left: the tabs run the other way. Web keeps `left` as is, so count from the
  // other end; native swaps `left` for `right` but not translateX, so slide the other way.
  const rtl = layoutRTL();
  const slot = rtl && Platform.OS === 'web' ? visible.length - 1 - Math.max(0, at) : Math.max(0, at);
  const target = (rtl && Platform.OS !== 'web' ? -1 : 1) * (4 + slot * itemW + (itemW - 46) / 2);
  const placed = useRef(false);
  useEffect(() => {
    if (!itemW) return;
    // First time: jump into place; afterwards, slide.
    if (!placed.current) {
      x.setValue(target);
      placed.current = true;
      return;
    }
    Animated.parallel([
      Animated.spring(x, { toValue: target, useNativeDriver: true, friction: 9, tension: 90 }),
      Animated.sequence([
        Animated.timing(stretch, { toValue: 1.6, duration: 110, useNativeDriver: true }),
        Animated.spring(stretch, { toValue: 1, useNativeDriver: true, friction: 5, tension: 120 }),
      ]),
    ]).start();
  }, [target, itemW, x, stretch]);

  // Out of the way while typing, so the field you're in stays in view.
  const typing = useKeyboardVisible();
  if (typing) return null;

  return (
    <View pointerEvents="box-none" style={[styles.outer, { paddingBottom: tabBottom }]}>
      <View onLayout={(e) => setBarW(e.nativeEvent.layout.width)} style={[styles.bar, { borderColor: c.border, boxShadow: `0px 10px 30px ${c.shadow}` }]}>
        {/* Frosted glass: blurred content behind a translucent tint. */}
        <BlurView intensity={60} tint={dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, styles.glass, { backgroundColor: c.tabBar }]} />
        {itemW > 0 && at >= 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.slider,
              {
                top: pillY,
                backgroundColor: c.accentSoft,
                transform: [
                  { translateX: x },
                  { scaleX: stretch },
                  { scaleY: stretch.interpolate({ inputRange: [1, 1.6], outputRange: [1, 0.82] }) },
                ],
              },
            ]}
          />
        )}
        {state.routes.map((route, i) => {
          const meta = TAB_META[route.name];
          if (!meta) return null;
          const focused = route.name === ownerName;
          const onPress = () => {
            const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (state.index !== i && !e.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Press
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={t(meta.title)}
              style={styles.item}>
              <View style={styles.iconPill} onLayout={i === visible[0]?.i ? (e) => setPillY(e.nativeEvent.layout.y) : undefined}>
                <TabIcon name={route.name} icon={meta.icon} focused={focused} color={focused ? active : c.textMuted} />
              </View>
              <FitLabel text={t(meta.title)} color={focused ? active : c.textMuted} bold={focused} />
            </Press>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, alignItems: 'center' },
  bar: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 520,
    height: 76,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  glass: { borderRadius: radius.pill, overflow: 'hidden' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  slider: { position: 'absolute', left: 0, width: 46, height: 34, borderRadius: 17 },
  // overflow hidden: the wide measuring box inside must never widen the page.
  label: { alignSelf: 'stretch', paddingHorizontal: 2, alignItems: 'center', overflow: 'hidden' },
  measure: { position: 'absolute', top: 0, left: 0, width: 400, opacity: 0, alignItems: 'flex-start' },
  iconPill: { width: 46, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
