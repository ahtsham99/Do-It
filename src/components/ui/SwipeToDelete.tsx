import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press, tap } from './Pressable';
import { Text } from './Text';
import { layoutRTL, t } from '@/lib/i18n';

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

export interface SwipeAction {
  label: string;
  icon: IconName;
  color: string;
  onPress: () => void;
}
const ROUND = 52;
/** Width of a labelled action (icon with its name under it). */
const LABELLED_W = 66;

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
  actions,
  labelled = false,
}: {
  /** Extra buttons revealed before Delete (all shown as round buttons). */
  actions?: SwipeAction[];
  /** Show each action's name under its icon (rounded squares instead of circles). */
  labelled?: boolean;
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
  // Round buttons fit inside the row with a little room above and below, so a
  // short row never clips them once they've grown to full size.
  const [rowH, setRowH] = useState(0);
  const round = rowH ? Math.max(32, Math.min(ROUND, rowH - 8)) : ROUND;
  // With extra actions, every action is a round button; on its own, Delete is a wide pill.
  // Labels need a little height; very short rows fall back to icons only.
  const named = labelled && round >= 44;
  const btnW = named ? LABELLED_W : round;
  const width = actions?.length ? (actions.length + 1) * (btnW + 8) + GAP : ACTION_W;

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
  const latest = useRef({ snap, remove, complete, canComplete: !!onComplete, width });
  useEffect(() => {
    latest.current = { snap, remove, complete, canComplete: !!onComplete, width };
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
        const stop = Math.max(FULL_SWIPE, latest.current.width + 20);
        x.setValue(next < -stop ? -stop + (next + stop) * 0.3 : next);
      },
      onPanResponderRelease: (_, g) => {
        const end = offset.current + g.dx;
        armed.current = false;
        if (latest.current.canComplete && offset.current === 0 && end > 0) {
          if (end >= COMPLETE_AT || (g.vx > 1.2 && end > COMPLETE_AT / 2)) latest.current.complete();
          else latest.current.snap(0);
          return;
        }
        const w = latest.current.width;
        // A long swipe deletes only when Delete is the sole action.
        if (w === ACTION_W && (end < -FULL_SWIPE || (g.vx < -1.6 && end < -w))) latest.current.remove();
        else if (end < -w / 2 || g.vx < -0.6) latest.current.snap(-w);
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
  const actionScale = x.interpolate({ inputRange: [-width, -20, 0], outputRange: [1, 0.6, 0.6], extrapolate: 'clamp' });
  // The green tick on the left fades in, then grows to full size once letting go would complete.
  const doneOpacity = x.interpolate({ inputRange: [0, 12, 50], outputRange: [0, 0, 1], extrapolate: 'clamp' });
  const doneScale = x.interpolate({ inputRange: [0, COMPLETE_AT - 1, COMPLETE_AT], outputRange: [0.6, 0.85, 1], extrapolate: 'clamp' });

  return (
    <View style={style} onLayout={(e) => setRowH(Math.round(e.nativeEvent.layout.height))}>
      {onComplete && (
        <Animated.View
          pointerEvents="none"
          style={[styles.under, styles.left, pinLeft(), { opacity: doneOpacity, transform: [{ scale: doneScale }] }]}>
          <View style={[styles.action, { backgroundColor: dark ? SYSTEM_GREEN.dark : SYSTEM_GREEN.light, borderRadius: 999, width: COMPLETE_AT - GAP }]}>
            <Icon name={done ? 'arrow-undo' : 'checkmark'} size={24} color="#fff" />
          </View>
        </Animated.View>
      )}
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
                style={[styles.round, named && styles.named, { width: btnW, height: round, backgroundColor: a.color }]}>
                <Icon name={a.icon} size={named ? 18 : round < 44 ? 18 : 20} color="#fff" />
                {named && <Text color="#fff" style={styles.name} numberOfLines={1}>{a.label}</Text>}
              </Press>
            ))}
            <Press onPress={remove} accessibilityRole="button" accessibilityLabel={label} style={[styles.round, named && styles.named, { width: btnW, height: round, backgroundColor: dark ? SYSTEM_RED.dark : SYSTEM_RED.light }]}>
              <Icon name="trash" size={named ? 18 : round < 44 ? 18 : 20} color="#fff" />
              {named && <Text color="#fff" style={styles.name} numberOfLines={1}>{label}</Text>}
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
const pinRight = () => (Platform.OS !== 'web' && layoutRTL() ? { right: undefined, left: 0 } : null);
const pinLeft = () => (Platform.OS !== 'web' && layoutRTL() ? { left: undefined, right: 0 } : null);

const styles = StyleSheet.create({
  under: { position: 'absolute', top: 0, bottom: 0, right: 0, width: ACTION_W - GAP, alignItems: 'flex-end', justifyContent: 'center', transformOrigin: 'right' },
  left: { right: undefined, left: 0, width: COMPLETE_AT - GAP, alignItems: 'flex-start', transformOrigin: 'left' },
  rounds: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  round: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  named: { borderRadius: 16, gap: 2 },
  name: { color: '#fff', fontSize: 11, fontWeight: '600' },
  action: { width: ACTION_W - GAP, height: '100%', maxHeight: 64, alignItems: 'center', justifyContent: 'center' },
});
