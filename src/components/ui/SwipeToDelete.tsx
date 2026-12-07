import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press, tap } from './Pressable';
import { isRTL, t } from '@/lib/i18n';

const ACTION_W = 112;
const GAP = 10;
/** iOS system red. */
const SYSTEM_RED = { light: '#FF3B30', dark: '#FF453A' };
const FULL_SWIPE = 200;

// Only one row stays open at a time.
let closeOpen: (() => void) | null = null;

export interface SwipeAction {
  label: string;
  icon: IconName;
  color: string;
  onPress: () => void;
}
const ROUND = 52;

/**
 * Swipe left to reveal Delete (and any extra `actions`, shown as round buttons before it); swipe far left to delete straight away.
 * Vertical scrolling and taps on the content keep working.
 */
export function SwipeToDelete({
  children,
  onDelete,
  borderRadius = radius.xl,
  style,
  label = t('Delete'),
  actions,
}: {
  actions?: SwipeAction[];
  children: ReactNode;
  onDelete: () => void;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
  label?: string;
}) {
  const { dark } = useTheme();
  const [x] = useState(() => new Animated.Value(0));
  const offset = useRef(0);
  const [open, setOpen] = useState(false);
  // With extra actions, every action is a round button; on its own, Delete is a wide pill.
  const width = actions?.length ? (actions.length + 1) * (ROUND + 8) + GAP : ACTION_W;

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

  // The gesture handler is created once; it reads the latest snap/remove from here
  // so it never acts on an out-of-date item.
  const latest = useRef({ snap, remove, width });
  useEffect(() => {
    latest.current = { snap, remove, width };
  });

  // Refs are only read inside the gesture callbacks below, never during render.
  // eslint-disable-next-line react-hooks/refs
  const [responder] = useState(() =>
    PanResponder.create({
      // Claim only clear horizontal drags, so vertical scroll and taps still work.
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const next = Math.min(0, offset.current + g.dx);
        const stop = Math.max(FULL_SWIPE, latest.current.width + 20);
        x.setValue(next < -stop ? -stop + (next + stop) * 0.3 : next);
      },
      onPanResponderRelease: (_, g) => {
        const end = offset.current + g.dx;
        const w = latest.current.width;
        // A long swipe deletes only when Delete is the sole action.
        if (w === ACTION_W && (end < -FULL_SWIPE || (g.vx < -1.6 && end < -w))) latest.current.remove();
        else if (end < -w / 2 || g.vx < -0.6) latest.current.snap(-w);
        else latest.current.snap(0);
      },
      onPanResponderTerminate: () => latest.current.snap(offset.current),
    }),
  );

  // The red pill sits apart from the row and grows in as you swipe.
  const actionOpacity = x.interpolate({ inputRange: [-50, -12, 0], outputRange: [1, 0, 0], extrapolate: 'clamp' });
  const actionScale = x.interpolate({ inputRange: [-width, -20, 0], outputRange: [1, 0.6, 0.6], extrapolate: 'clamp' });

  return (
    <View style={style}>
      <Animated.View pointerEvents={open ? 'box-none' : 'none'} style={[styles.under, { width: width - GAP }, pinRight(), { opacity: actionOpacity, transform: [{ scale: actionScale }] }]}>
        {actions?.length ? (
          <View style={styles.rounds}>
            {actions.map((a) => (
              <Press
                key={a.label}
                onPress={() => {
                  close();
                  a.onPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={a.label}
                style={[styles.round, { backgroundColor: a.color }]}>
                <Icon name={a.icon} size={20} color="#fff" />
              </Press>
            ))}
            <Press onPress={remove} accessibilityRole="button" accessibilityLabel={label} style={[styles.round, { backgroundColor: dark ? SYSTEM_RED.dark : SYSTEM_RED.light }]}>
              <Icon name="trash" size={20} color="#fff" />
            </Press>
          </View>
        ) : (
          <Press
            onPress={remove}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={[styles.action, { backgroundColor: dark ? SYSTEM_RED.dark : SYSTEM_RED.light, borderRadius: 999 }]}>
            <Icon name="trash" size={22} color="#fff" />
          </Press>
        )}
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

const styles = StyleSheet.create({
  under: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_W - GAP, alignItems: 'flex-end', justifyContent: 'center', transformOrigin: 'right' },
  rounds: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center' },
  action: { width: ACTION_W - GAP, height: '100%', maxHeight: 64, alignItems: 'center', justifyContent: 'center' },
});
