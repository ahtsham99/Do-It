import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Press, tap } from './Pressable';
import { isRTL, t } from '@/lib/i18n';

const ACTION_W = 112;
const GAP = 10;
/** iOS system red. */
const SYSTEM_RED = { light: '#FF3B30', dark: '#FF453A' };
const FULL_SWIPE = 200;
/** iOS system green, for swipe right to complete. */
const SYSTEM_GREEN = { light: '#34C759', dark: '#30D158' };
/** How far right a row must be dragged before letting go marks it done. */
const COMPLETE_AT = 90;
const COMPLETE_MAX = 140;

// Only one row stays open at a time.
let closeOpen: (() => void) | null = null;

/**
 * Swipe left to reveal Delete; swipe far left to delete straight away.
 * With `onComplete`, swipe right past the green tick to mark the item done
 * (or not done again), then the row springs back.
 * Vertical scrolling and taps on the content keep working.
 */
export function SwipeToDelete({
  children,
  onDelete,
  borderRadius = radius.xl,
  style,
  label = t('Delete'),
  onComplete,
  done = false,
}: {
  children: ReactNode;
  onDelete: () => void;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  label?: string;
  /** Turns on swipe right. Called once the swipe passes the tick. */
  onComplete?: () => void;
  /** Whether the item is already done, so the swipe right shows undo instead. */
  done?: boolean;
}) {
  const { dark } = useTheme();
  const [x] = useState(() => new Animated.Value(0));
  const offset = useRef(0);
  const [open, setOpen] = useState(false);

  const snap = (to: number) => {
    offset.current = to;
    setOpen(to !== 0);
    Animated.spring(x, { toValue: to, useNativeDriver: true, friction: 9, tension: 80 }).start();
    if (to !== 0) {
      if (closeOpen && closeOpen !== close) closeOpen();
      closeOpen = close;
    } else if (closeOpen === close) closeOpen = null;
  };
  const close = () => snap(0);

  const remove = () => {
    tap('medium');
    Animated.timing(x, { toValue: -600, duration: 180, useNativeDriver: true }).start(() => {
      x.setValue(0);
      offset.current = 0;
      setOpen(false);
      onDelete();
    });
  };

  const complete = () => {
    tap('medium');
    snap(0);
    onComplete?.();
  };

  // The gesture handler is created once; it reads the latest callbacks from here
  // so it never acts on an out-of-date item.
  const latest = useRef({ snap, remove, complete, canComplete: !!onComplete });
  useEffect(() => {
    latest.current = { snap, remove, complete, canComplete: !!onComplete };
  });
  // Light tick when a swipe right crosses the point where letting go completes it.
  const armed = useRef(false);

  // Refs are only read inside the gesture callbacks below, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      // Claim only clear horizontal drags, so vertical scroll and taps still work.
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        // Swiping right only completes from a closed row; an open row just closes.
        const maxRight = latest.current.canComplete && offset.current === 0 ? Infinity : 0;
        const next = Math.min(maxRight, offset.current + g.dx);
        if (next > 0) {
          const isArmed = next >= COMPLETE_AT;
          if (isArmed !== armed.current) {
            armed.current = isArmed;
            if (isArmed) tap('light');
          }
          x.setValue(next > COMPLETE_MAX ? COMPLETE_MAX + (next - COMPLETE_MAX) * 0.3 : next);
          return;
        }
        x.setValue(next < -FULL_SWIPE ? -FULL_SWIPE + (next + FULL_SWIPE) * 0.3 : next);
      },
      onPanResponderRelease: (_, g) => {
        const end = offset.current + g.dx;
        armed.current = false;
        if (latest.current.canComplete && offset.current === 0 && end > 0) {
          if (end >= COMPLETE_AT || (g.vx > 1.2 && end > COMPLETE_AT / 2)) latest.current.complete();
          else latest.current.snap(0);
          return;
        }
        if (end < -FULL_SWIPE || (g.vx < -1.6 && end < -ACTION_W)) latest.current.remove();
        else if (end < -ACTION_W / 2 || g.vx < -0.6) latest.current.snap(-ACTION_W);
        else latest.current.snap(0);
      },
      onPanResponderTerminate: () => {
        armed.current = false;
        latest.current.snap(offset.current);
      },
    }),
  );

  // The red pill sits apart from the row and grows in as you swipe.
  const actionOpacity = x.interpolate({ inputRange: [-50, -12, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' });
  const actionScale = x.interpolate({ inputRange: [-ACTION_W, -20, 0], outputRange: [1, 0.6, 0.6], extrapolate: 'clamp' });
  // The green tick on the left fades in, then grows to full size once letting go would complete.
  const doneOpacity = x.interpolate({ inputRange: [0, 12, 50], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  const doneScale = x.interpolate({ inputRange: [0, COMPLETE_AT - 1, COMPLETE_AT], outputRange: [0.6, 0.85, 1], extrapolate: 'clamp' });

  return (
    <View style={style}>
      {onComplete && (
        <Animated.View
          pointerEvents="none"
          style={[styles.under, styles.left, pinLeft(), { opacity: doneOpacity, transform: [{ scale: doneScale }] }]}>
          <View style={[styles.action, { backgroundColor: dark ? SYSTEM_GREEN.dark : SYSTEM_GREEN.light, borderRadius: 999, width: COMPLETE_AT - GAP }]}>
            <Icon name={done ? 'arrow-undo' : 'checkmark'} size={24} color="#fff" />
          </View>
        </Animated.View>
      )}
      <Animated.View pointerEvents={open ? 'box-none' : 'none'} style={[styles.under, pinRight(), { opacity: actionOpacity, transform: [{ scale: actionScale }] }]}>
        <Press
          onPress={remove}
          accessibilityRole="button"
          accessibilityLabel={label}
          style={[styles.action, { backgroundColor: dark ? SYSTEM_RED.dark : SYSTEM_RED.light, borderRadius: 999 }]}>
          <Icon name="trash" size={22} color="#fff" />
        </Press>
      </Animated.View>
      <Animated.View {...responder.panHandlers} style={{ transform: [{ translateX: x }] }}>
        {children}
        {/* While open, a tap on the content closes the row instead of opening it. */}
        {open && <Press haptic={false} onPress={close} style={StyleSheet.absoluteFill} accessibilityLabel={t('Close')} />}
      </Animated.View>
    </View>
  );
}

// Keep the pill on the right in right-to-left too, where the swipe still reveals it.
// Native swaps left and right in RTL, so ask for `left` there; web keeps `right`.
const pinRight = () => (Platform.OS !== 'web' && isRTL() ? { right: undefined, left: 0 } : null);
const pinLeft = () => (Platform.OS !== 'web' && isRTL() ? { left: undefined, right: 0 } : null);

const styles = StyleSheet.create({
  under: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_W - GAP, alignItems: 'flex-end', justifyContent: 'center', transformOrigin: 'right' },
  left: { right: undefined, left: 0, width: COMPLETE_AT - GAP, alignItems: 'flex-start', transformOrigin: 'left' },
  action: { width: ACTION_W - GAP, height: '100%', maxHeight: 64, alignItems: 'center', justifyContent: 'center' },
});
