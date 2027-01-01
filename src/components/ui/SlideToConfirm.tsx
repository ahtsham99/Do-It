import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { useSwipeBackFromEdgeOnly } from '@/hooks/useSwipeBackFromEdgeOnly';
import { layoutRTL } from '@/lib/i18n';
import { APPLE_RED, useTheme } from '@/theme';

import { GlassFill, ScreenGlass, liquidGlass } from './Glass';
import { Icon } from './Icon';
import { tap } from './Pressable';
import { Text } from './Text';

const TRACK = 60;
const INSET = 4;
const THUMB = TRACK - INSET * 2;
/** How much the thumb grows while it's held. Turned to glass, it fills the height of the track, like Apple's sliders. */
const HELD = liquidGlass ? TRACK / THUMB : 1.06;
/** How far past the thumb a finger can land and still take hold of it. */
const GRIP = 14;
/** Share of the track the thumb must pass before letting go confirms. */
const CONFIRM_AT = 0.85;

/**
 * For a step that can't be taken back: drag the thumb all the way across to
 * confirm. Let go early and it springs home. Screen readers get a plain
 * "activate" action instead of the drag.
 *
 * Only the thumb can be dragged. Swiping right anywhere on a page is how iPhone
 * goes back, so a swipe that happens to start on the track must do nothing.
 *
 * iOS 26+: Liquid Glass in Apple's red, which swells and lights up under the
 * finger. The white thumb turns into clear glass while it's held, and bends the
 * words it slides over. Elsewhere: plain red, and the thumb stays white.
 */
export function SlideToConfirm({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const { dark } = useTheme();
  const red = dark ? APPLE_RED.dark : APPLE_RED.light;
  useSwipeBackFromEdgeOnly();
  const [x] = useState(() => new Animated.Value(0));
  const [held] = useState(() => new Animated.Value(0));
  const [trackW, setTrackW] = useState(0);
  const travel = Math.max(1, trackW - TRACK);
  const dir = layoutRTL() ? -1 : 1;
  const done = useRef(false);
  const past = useRef(false);
  // Read by the gesture handlers, which are made once.
  const live = useRef({ travel, dir, onConfirm });
  useEffect(() => {
    live.current = { travel, dir, onConfirm };
  }, [travel, dir, onConfirm]);

  // eslint-disable-next-line react-hooks/refs -- refs are read in the gesture callbacks, not during render
  const [pan] = useState(() => {
    const along = (dx: number) => Math.min(live.current.travel, Math.max(0, dx * live.current.dir));
    const hold = (on: boolean) => Animated.timing(held, { toValue: on ? 1 : 0, duration: on ? 140 : 220, useNativeDriver: false }).start();
    const home = () => {
      hold(false);
      // Without a bounce: that would throw the thumb out of the end of the track.
      Animated.spring(x, { toValue: 0, stiffness: 320, damping: 36, mass: 1, useNativeDriver: false }).start();
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => !done.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        past.current = false;
        tap('light');
        hold(true);
      },
      onPanResponderMove: (_, g) => {
        const at = along(g.dx);
        x.setValue(at);
        // A notch under the finger where letting go starts to count.
        const now = at >= live.current.travel * CONFIRM_AT;
        if (now && !past.current) tap('medium');
        past.current = now;
      },
      onPanResponderRelease: (_, g) => {
        const { travel: end } = live.current;
        if (along(g.dx) < end * CONFIRM_AT) return home();
        done.current = true;
        tap('success');
        hold(false);
        Animated.timing(x, { toValue: end, duration: 120, useNativeDriver: false }).start(() => live.current.onConfirm());
      },
      onPanResponderTerminate: home,
    });
  });

  // Made once: with gesture code around, the compiler doesn't keep these, and new ones would restart a movement.
  const moves = useMemo(() => ({ transform: [{ translateX: Animated.multiply(x, dir) }] }), [x, dir]);
  const swells = useMemo(() => ({ transform: [{ scale: held.interpolate({ inputRange: [0, 1], outputRange: [1, HELD] }) }] }), [held]);
  const melts = useMemo(() => ({ opacity: held.interpolate({ inputRange: [0, 1], outputRange: [1, liquidGlass ? 0 : 1] }) }), [held]);
  const fades = useMemo(() => ({ opacity: x.interpolate({ inputRange: [0, travel * 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }), [x, travel]);

  const arrow = layoutRTL() ? 'chevron-back' : 'chevron-forward';
  return (
    <View
      onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onConfirm()}
      style={styles.track}>
      <ScreenGlass radius={TRACK / 2} tint={red} interactive fallback="solid" fallbackColor={red} style={styles.swelling}>
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.words, fades]}>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.25} color="#FFFFFF" style={styles.label}>
            {label}
          </Text>
        </Animated.View>
        <Animated.View {...pan.panHandlers} style={[styles.grip, moves]}>
          <Animated.View style={[styles.thumb, swells]}>
            {liquidGlass && <GlassFill clear radius={THUMB / 2} fallbackColor="transparent" />}
            {liquidGlass && <Icon name={arrow} size={24} color="#FFFFFF" />}
            {/* On top of the glass, never around it: glass inside something see-through goes blank. */}
            <Animated.View style={[StyleSheet.absoluteFill, styles.cap, melts]}>
              <Icon name={arrow} size={24} color={red} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </ScreenGlass>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: TRACK },
  // Liquid Glass grows a little past its box while it's touched.
  swelling: { overflow: 'visible' },
  words: { alignItems: 'center', justifyContent: 'center', paddingStart: TRACK + 6, paddingEnd: 18 },
  label: { fontSize: 17, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  grip: { position: 'absolute', top: 0, bottom: 0, start: 0, width: TRACK + GRIP, padding: INSET },
  thumb: { width: THUMB, height: THUMB, alignItems: 'center', justifyContent: 'center' },
  cap: { borderRadius: THUMB / 2, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 1px 4px rgba(0,0,0,0.18)' },
});
