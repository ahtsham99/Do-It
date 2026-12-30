import { BlurView } from 'expo-blur';
import { createContext, useContext, useEffect, useMemo, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Platform, StyleSheet, View, useWindowDimensions, type ScrollViewProps } from 'react-native';
import { registerScroll } from '@/demo/remote'; // TEST BUILD ONLY
import Animated, { Easing, interpolate, scrollTo as uiScrollTo, useAnimatedReaction, withTiming, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { useTabBarBottom, useTopInset } from '@/hooks/useTopInset';
import { TAB_BAR_SPACE, font, space, useTheme } from '@/theme';

import { Glow } from './Glow';
import { Icon } from './Icon';
import { Press } from './Pressable';
import { Text } from './Text';
import { t } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';
import { foldBarOnUI } from '@/features/tabbar/barState';
import { DueBell } from '@/features/today/DueBell';
import { textEms } from '@/features/today/titleSize';
import { useWaiting } from '@/features/today/tucked';

export const MAX_WIDTH = 640;
const web = Platform.OS === 'web';

type Row = ComponentRef<typeof View> | null;

/** Lets something inside a Screen scroll itself into view (see features/spotlight), or stay above the keyboard while you type. */
export const ScreenScroll = createContext<{ reveal: (node: Row) => void; aboveKeyboard: (node: Row) => void } | null>(null);

/** Lets a screen without a `title` (Today) name the slim bar that shows once its big title scrolls away. */
const BarTitle = createContext<((title: string | undefined) => void) | null>(null);
export function useScreenBarTitle(title: string | undefined) {
  const set = useContext(BarTitle);
  useEffect(() => {
    set?.(title);
    return () => set?.(undefined);
  }, [set, title]);
}

/** Height of the slim title bar under the status bar. */
const BAR = 44;

/**
 * Standard tab screen: serif title with a quiet subtitle, optional round
 * actions on the right, and a scrolling body that clears the floating tab bar.
 * Scrolling down folds the big title into a slim bar at the top (tap it to go
 * back up) and folds the tab bar; scrolling up opens the tab bar again.
 */
export function Screen({
  title,
  subtitle,
  right,
  children,
  contentStyle,
  onTitlePress,
  titleTour,
  onBack,
  backLabel,
  ...scrollProps
}: {
  /**
   * A page that slid in over the tabs (Settings, Countdowns, Your progress):
   * shows "‹ backLabel" above the title, and leaves the tab bar alone.
   */
  onBack?: () => void;
  backLabel?: string;
  title?: string;
  /** Makes the title a menu button (with a ▾), e.g. to switch folders. */
  onTitlePress?: () => void;
  /** Lets the app tour light up the title (see features/tour). */
  titleTour?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
} & ScrollViewProps) {
  const { c, dark } = useTheme();
  const tabBottom = useTabBarBottom();
  const top = useTopInset();
  const scroll = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue(0);
  const last = useSharedValue(0);
  // Where the big title ends, in the list: the slim bar fades in as it passes under the status bar.
  const titleEnd = useSharedValue(64);
  const [barTitle, setBarTitle] = useState<string | undefined>(undefined);
  const slimTitle = title ?? barTitle;
  // At night the glow behind the top of the page is the app colour itself, so the way back is white there.
  const overGlow = dark ? c.text : c.accentInk;

  // How far you've scrolled the same way in a row; the bar only folds or opens after a clear move,
  // so small jitters and the bounce at either end don't flip it back and forth.
  const run = useSharedValue(0);
  const page = !!onBack;
  // Due now alerts that were slid away wait behind a bell at the top of every tab (Today puts it in its own top row).
  const bell = useWaiting() > 0 && !page;
  // Beside the bell a long title ("Erinnerungen", next to Notes) gets a little smaller, instead of breaking in two.
  const [titleRoom, setTitleRoom] = useState(Infinity);
  const { fontScale } = useWindowDimensions();
  const beside = bell && title ? { fontSize: Math.min(font.display.fontSize, Math.floor(titleRoom / textEms(title) / fontScale)) } : undefined;
  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      if (page) {
        y.value = e.contentOffset.y;
        return;
      }
      const at = e.contentOffset.y;
      const max = e.contentSize.height - e.layoutMeasurement.height;
      const dy = at - last.value;
      last.value = at;
      y.value = at;
      // Near the top, or too little to scroll: the tab bar stays open.
      if (at <= 24 || max < 140) {
        run.value = 0;
        return foldBarOnUI(false);
      }
      // The bounce at the very bottom isn't the user scrolling back up.
      if (at >= max - 2) return;
      if (dy === 0) return;
      run.value = (dy > 0) === (run.value > 0) ? run.value + dy : dy;
      if (run.value > 28 && at > 64) foldBarOnUI(true);
      else if (run.value < -36) foldBarOnUI(false);
    },
  });

  // TEST BUILD ONLY: an even scroll that a script can ask for.
  const demoY = useSharedValue(-1);
  useAnimatedReaction(
    () => demoY.value,
    (v) => {
      if (v >= 0) uiScrollTo(scroll, 0, v, false);
    },
  );
  const demoName = title ?? 'Today';
  useEffect(
    () =>
      registerScroll(demoName, (to: number, ms: number) => {
        demoY.value = Math.max(0, y.get());
        demoY.value = withTiming(to, { duration: ms, easing: Easing.bezier(0.45, 0, 0.15, 1) });
      }),
    [demoName, demoY, y],
  );

  const ctx = useMemo(
    () => ({
      // Bring a row to about a third of the way down the screen.
      reveal: (node: Row) => {
        const sv = scroll.current;
        if (!node || !sv) return;
        node.measureInWindow((_x, ny, _w, h) => {
          (sv as unknown as ComponentRef<typeof View>).measureInWindow((_sx: number, sy: number, _sw: number, sh: number) => {
            const into = ny - sy;
            if (into > 60 && into + h < sh * 0.85) return; // already in view
            scroll.current?.scrollTo({ y: Math.max(0, y.get() + into - sh / 3), animated: true });
          });
        });
      },
      // iPhone lifts a field above the keyboard once, as the keyboard opens (automaticallyAdjustKeyboardInsets).
      // This does it again when the page around the field grows. (There's no Keyboard.metrics in a browser.)
      aboveKeyboard: (node: Row) => {
        const keyboard = Keyboard.metrics?.();
        if (!node || !keyboard) return;
        node.measureInWindow((_x, ny, _w, h) => {
          const hidden = ny + h + space.sm - keyboard.screenY;
          if (hidden > 0) scroll.current?.scrollTo({ y: y.get() + hidden, animated: true });
        });
      },
    }),
    [scroll, y],
  );

  const slimStyle = useAnimatedStyle(() => {
    const opacity = interpolate(y.value, [titleEnd.value - 40, titleEnd.value - 8], [0, 1], 'clamp');
    // A browser also gives taps to what can't be seen, so the buttons under the bar (Today's "…") did nothing.
    return web ? { opacity, display: opacity ? 'flex' : 'none' } : { opacity };
  });
  const slimTextStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(y.value, [titleEnd.value - 40, titleEnd.value - 8], [8, 0], 'clamp') }],
  }));
  // The big title fades as it slides under the slim bar, and grows a touch when you pull down.
  const headerStyle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, titleEnd.value - 12], [1, 0.15], 'clamp'),
    transform: [{ scale: interpolate(y.value, [-120, 0], [1.08, 1], 'clamp') }],
  }));

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: top }]}>
      <Glow />
      <BarTitle.Provider value={setBarTitle}>
      <ScreenScroll.Provider value={ctx}>
      <Animated.ScrollView ref={scroll} keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: (page ? 0 : TAB_BAR_SPACE) + tabBottom + space.lg }, contentStyle]}
        scrollEventThrottle={16}
        {...scrollProps}
        onScroll={onScroll}>
        {/* One block with its own spacing, so the title sits at the same height on every page. */}
        {(onBack || title || right) && (
          <View style={styles.top}>
            {onBack && (
              <Press onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel={backLabel ?? t('Back')} style={styles.back}>
                <Icon name="chevron-back" size={22} color={overGlow} />
                {backLabel ? (
                  <Text color={overGlow} style={{ fontWeight: '600', fontSize: 17 }}>
                    {backLabel}
                  </Text>
                ) : null}
              </Press>
            )}
            {(title || right) && (
              <Animated.View
                style={[styles.header, styles.headerOrigin, headerStyle]}
                onLayout={(e) => {
                  titleEnd.value = e.nativeEvent.layout.y + e.nativeEvent.layout.height;
                }}>
                <View style={{ flex: 1, gap: 4 }} onLayout={(e) => setTitleRoom(e.nativeEvent.layout.width)}>
                  {title &&
                    (onTitlePress ? (
                      <TourSpot id={titleTour} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
                        <Press onPress={onTitlePress} accessibilityRole="button" accessibilityLabel={title} style={styles.titleButton}>
                          <Text variant="display" numberOfLines={1} style={{ flexShrink: 1 }}>
                            {title}
                          </Text>
                          <Icon name="chevron-down" size={20} color={c.text} />
                        </Press>
                      </TourSpot>
                    ) : (
                      <Text variant="display" numberOfLines={beside && 1} style={beside}>
                        {title}
                      </Text>
                    ))}
                  {subtitle && <Text color={c.textOnGlow}>{subtitle}</Text>}
                </View>
                {(right || bell) && (
                  <View style={styles.right}>
                    {bell && <DueBell />}
                    {right}
                  </View>
                )}
              </Animated.View>
            )}
          </View>
        )}
        {children}
      </Animated.ScrollView>
      </ScreenScroll.Provider>
      </BarTitle.Provider>
      {slimTitle ? (
        <Animated.View style={[styles.slim, { height: top + BAR }, slimStyle]} pointerEvents="box-none">
          {/* Frosted like the tab bar, with a hairline under it. */}
          <BlurView intensity={50} tint={dark ? 'dark' : 'light'} style={[StyleSheet.absoluteFill, { backgroundColor: c.tabBar, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: c.border }]} />
          <Press
            haptic={false}
            onPress={() => scroll.current?.scrollTo({ y: 0, animated: true })}
            accessibilityRole="header"
            accessibilityLabel={slimTitle}
            accessibilityHint={t('Back to the top')}
            style={[styles.slimTap, { top }]}>
            <Animated.View style={slimTextStyle}>
              <Text numberOfLines={1} style={styles.slimText}>
                {slimTitle}
              </Text>
            </Animated.View>
          </Press>
          {onBack && (
            <Press onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel={backLabel ?? t('Back')} style={[styles.slimBack, { top }]}>
              <Icon name="chevron-back" size={24} color={c.accentInk} />
            </Press>
          )}
          {bell && (
            <View style={[styles.slimBell, { top }]}>
              <DueBell look="bare" />
            </View>
          )}
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: space.lg,
    gap: space.md,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  top: { gap: space.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.sm },
  // Grows from the left when pulled down, like the system's big titles.
  headerOrigin: { transformOrigin: 'left top' },
  slim: { position: 'absolute', top: 0, left: 0, right: 0 },
  slimTap: { position: 'absolute', left: 60, right: 60, height: BAR, alignItems: 'center', justifyContent: 'center' },
  slimBack: { position: 'absolute', start: space.sm, width: 44, height: BAR, alignItems: 'center', justifyContent: 'center' },
  slimBell: { position: 'absolute', end: space.sm, width: 44, height: BAR, alignItems: 'center', justifyContent: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', marginStart: -6, paddingTop: space.xs },
  slimText: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  titleButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  right: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginStart: space.md, paddingTop: 2 },
});
