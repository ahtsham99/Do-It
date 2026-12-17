import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, View, useWindowDimensions, type GestureResponderHandlers, type StyleProp, type ViewStyle } from 'react-native';

import { layoutRTL } from '@/lib/i18n';
import { useTheme } from '@/theme';

/**
 * How far in from the leading edge a swipe back can start. Pushed pages (the
 * native stack) don't use this: iOS gives them its own swipe back, from
 * anywhere on the page on iOS 26. This is for the rest: sheets, the photo
 * viewer and onboarding steps.
 */
const EDGE = 44;
/** Past this share of the width, letting go goes back (like iOS, about a third). */
const GO_SHARE = 0.33;
/** A flick this fast (px/ms) goes back from a short distance too. */
const GO_VX = 0.35;

export interface EdgeSwipe {
  panHandlers: GestureResponderHandlers;
  /** How far the content has moved, in px (0 = in place). Drives the swipe. */
  x: Animated.Value;
  /** 0 in place → 1 gone: for a backdrop or shadow that fades with the swipe. */
  progress: Animated.AnimatedInterpolation<number>;
  /** translateX for whatever should follow the finger. */
  transform: { translateX: Animated.Value };
}

/**
 * Swipe in from the leading edge (left, or right in right-to-left languages)
 * to go back, the way iOS does it: the content follows your finger exactly,
 * you can drag it back and forth, and when you let go it either slides away
 * at your speed and goes back, or springs back into place.
 *
 * `after`: what happens once it has slid away. `'leave'` (sheets, routes)
 * leaves it there for the screen to close. `'return'` (steps inside one
 * screen) brings the content back in from the left, like the page before it
 * sliding into place.
 */
export function useEdgeSwipeBack({ onBack, enabled = true, after = 'leave' }: { onBack: () => void; enabled?: boolean; after?: 'leave' | 'return' }): EdgeSwipe {
  const { width } = useWindowDimensions();
  const [x] = useState(() => new Animated.Value(0));
  const latest = useRef({ onBack, enabled, width, after });
  useEffect(() => {
    latest.current = { onBack, enabled, width, after };
  });

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const dir = () => (layoutRTL() ? -1 : 1);
    const fromEdge = (startX: number) => (dir() > 0 ? startX <= EDGE : startX >= latest.current.width - EDGE);
    const busy = { current: false };
    const springBack = (vx: number) =>
      Animated.spring(x, { toValue: 0, velocity: vx, useNativeDriver: true, damping: 30, stiffness: 320, mass: 0.9, overshootClamping: true }).start();
    const finish = (dx: number, vx: number) => {
      const w = latest.current.width;
      busy.current = true;
      // Keep the finger's speed: a fast flick finishes fast, a slow push glides.
      const speed = Math.max(Math.abs(vx), 1.1); // px/ms
      const duration = Math.max(140, Math.min(300, (w - dx) / speed));
      Animated.timing(x, { toValue: w * dir(), duration, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
        latest.current.onBack();
        if (latest.current.after === 'return') {
          // The step before slides in from the left, like the page under a pushed one.
          x.setValue(-w * 0.3 * dir());
          Animated.timing(x, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(() => {
            busy.current = false;
          });
        } else busy.current = false;
      });
    };
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => {
        if (!latest.current.enabled || busy.current) return false;
        const dx = g.dx * dir();
        return fromEdge(g.moveX - g.dx) && dx > 6 && dx > Math.abs(g.dy) * 1.2;
      },
      onPanResponderGrant: () => x.stopAnimation(),
      onPanResponderTerminationRequest: () => false,
      // Exactly under the finger, never past the leading edge.
      onPanResponderMove: (_, g) => x.setValue(Math.max(0, g.dx * dir()) * dir()),
      onPanResponderRelease: (_, g) => {
        const dx = Math.max(0, g.dx * dir());
        const vx = g.vx * dir();
        const go = vx > GO_VX ? dx > 20 : vx < -GO_VX ? false : dx > latest.current.width * GO_SHARE;
        if (go) finish(dx, vx);
        else springBack(g.vx);
      },
      onPanResponderTerminate: () => springBack(0),
    });
  });

  const progress = x.interpolate({ inputRange: width ? [-width, 0, width] : [-1, 0, 1], outputRange: [1, 0, 1], extrapolate: 'clamp' });
  return { panHandlers: pan.panHandlers, x, progress, transform: { translateX: x } };
}

/**
 * A page or step that swipes back from the leading edge (see useEdgeSwipeBack).
 * The page slides with a soft shadow on its edge, over the app's background.
 */
export function EdgeSwipeBack({
  onBack,
  enabled = true,
  after = 'leave',
  style,
  children,
}: {
  onBack: () => void;
  enabled?: boolean;
  after?: 'leave' | 'return';
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { c } = useTheme();
  const swipe = useEdgeSwipeBack({ onBack, enabled, after });
  const shadow = swipe.x.interpolate({ inputRange: [-1, 0, 1, 60], outputRange: [0.25, 0, 0.25, 0.25], extrapolate: 'clamp' });
  return (
    <View {...swipe.panHandlers} style={[styles.fill, { backgroundColor: c.bg }, style]}>
      <Animated.View style={[styles.fill, { transform: [swipe.transform] }]}>
        {children}
        {/* The edge shadow iOS draws on a page you're swiping away. */}
        <Animated.View pointerEvents="none" style={[styles.edge, layoutRTL() ? styles.edgeRight : styles.edgeLeft, { opacity: shadow }]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  edge: { position: 'absolute', top: 0, bottom: 0, width: 1, backgroundColor: '#000', shadowColor: '#000', shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  edgeLeft: { left: -1 },
  edgeRight: { right: -1 },
});

/**
 * For a plain bottom sheet: drag it down to close. Spread `panHandlers` on
 * the sheet and add `style`; lists inside keep scrolling, a drag anywhere else
 * (the title, the gaps) pulls the sheet down.
 */
export function useDragToClose(onClose: () => void) {
  const [y] = useState(() => new Animated.Value(0));
  const latest = useRef(onClose);
  useEffect(() => {
    latest.current = onClose;
  });
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const settle = () =>
      Animated.spring(y, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 260,
      }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => g.dy > 8 && g.dy > Math.abs(g.dx) * 1.2,
      onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_, g) => {
        if (g.dy > 100 || (g.dy > 30 && g.vy > 0.8)) {
          Animated.timing(y, {
            toValue: 800,
            duration: 180,
            useNativeDriver: true,
          }).start(() => {
            latest.current();
            y.setValue(0);
          });
        } else settle();
      },
      onPanResponderTerminate: settle,
    });
  });
  return {
    panHandlers: pan.panHandlers,
    y,
    style: { transform: [{ translateY: y }] },
  };
}
