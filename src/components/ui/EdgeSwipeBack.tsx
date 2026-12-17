import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';

import { layoutRTL } from '@/lib/i18n';

/** How far in from the edge a swipe back can start. */
const EDGE = 28;
/** How far (or how fast) the swipe has to go before it counts. */
const GO_DX = 70;
const GO_VX = 0.45;

/**
 * Swipe in from the leading edge (left, or right in right-to-left languages)
 * to go back, like iOS's own swipe back. For every page that has a Back,
 * Close or Done button but isn't a pushed native screen (those swipe back on
 * their own): tab pages like Settings, modals, sheets and in-page steps.
 * The page follows the finger a little so it's clear what's happening.
 */
export function EdgeSwipeBack({
  onBack,
  enabled = true,
  follow = true,
  style,
  children,
}: {
  onBack: () => void;
  enabled?: boolean;
  /** Slide the page with the finger (off for sheets, which slide down when they close). */
  follow?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const { width } = useWindowDimensions();
  const [x] = useState(() => new Animated.Value(0));
  const latest = useRef({ onBack, enabled, width, follow });
  useEffect(() => {
    latest.current = { onBack, enabled, width, follow };
  });

  // Refs are only read inside the gesture callbacks, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() => {
    const dir = () => (layoutRTL() ? -1 : 1);
    const fromEdge = (startX: number) => (dir() > 0 ? startX <= EDGE : startX >= latest.current.width - EDGE);
    const settle = () =>
      Animated.spring(x, {
        toValue: 0,
        useNativeDriver: true,
        damping: 22,
        stiffness: 260,
      }).start();
    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: (_, g) => {
        if (!latest.current.enabled) return false;
        const dx = g.dx * dir();
        return fromEdge(g.moveX - g.dx) && dx > 8 && dx > Math.abs(g.dy) * 1.4;
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => latest.current.follow && x.setValue(Math.max(0, g.dx * dir()) * 0.5 * dir()),
      onPanResponderRelease: (_, g) => {
        const dx = g.dx * dir();
        const vx = g.vx * dir();
        if (dx > GO_DX || (dx > 24 && vx > GO_VX)) {
          latest.current.onBack();
        }
        settle();
      },
      onPanResponderTerminate: settle,
    });
  });

  return (
    <Animated.View {...pan.panHandlers} style={[styles.fill, style, { transform: [{ translateX: x }] }]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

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
    style: { transform: [{ translateY: y }] },
  };
}
