import { useEffect, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTopInset } from '@/hooks/useTopInset';
import { radius, space, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press } from './Pressable';
import { Text } from './Text';
import { t } from '@/lib/i18n';

interface ToastAction {
  label: string;
  onPress: () => void;
}
interface Toast {
  id: number;
  /** How long it stays up, in ms. */
  ms: number;
  text: string;
  icon?: IconName;
  action?: ToastAction;
}
/** An Undo stays up this long, and its ring counts it down. */
const UNDO_MS = 5000;
let current: Toast | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** Brief message at the top. With an action (e.g. Undo) it stays a little longer. */
export function showToast(text: string, icon: IconName = 'checkmark-circle', action?: ToastAction) {
  const ms = action ? UNDO_MS : 2400;
  current = { id: Date.now(), text, icon, action, ms };
  emit();
  if (timer) clearTimeout(timer);
  timer = setTimeout(hide, ms);
}

function hide() {
  current = null;
  emit();
}

export function ToastHost() {
  const toast = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => current,
    () => current,
  );
  const { c } = useTheme();
  const top = useTopInset();
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(anim, { toValue: toast ? 1 : 0, useNativeDriver: true, friction: 8 }).start();
  }, [toast, anim]);

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { alignItems: 'center' }]}>
      <Animated.View
        pointerEvents={toast?.action ? 'auto' : 'none'}
        style={[
          styles.toast,
          {
            top: top + space.sm,
            backgroundColor: c.ink,
            opacity: anim,
            transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
          },
        ]}>
        {toast?.action ? (
          <UndoRing key={toast.id} ms={toast.ms} color={c.flame} text={c.inkText} />
        ) : (
          toast?.icon && <Icon name={toast.icon} size={20} color={c.flame} />
        )}
        <Text variant="bodyStrong" color={c.inkText} style={{ flexShrink: 1 }}>
          {toast ? t(toast.text) : ''}
        </Text>
        {toast?.action && (
          <Press
            onPress={() => {
              const a = toast.action!;
              hide();
              a.onPress();
            }}
            hitSlop={10}
            accessibilityRole="button"
            style={{ marginStart: space.sm, paddingHorizontal: space.md, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: 'rgba(127,127,127,0.25)' }}>
            <Text variant="bodyStrong" color={c.inkText}>
              {t(toast.action.label)}
            </Text>
          </Press>
        )}
      </Animated.View>
    </View>
  );
}

const RING = 26;
const RING_STROKE = 2.5;
const RING_R = (RING - RING_STROKE) / 2;
const RING_LEN = 2 * Math.PI * RING_R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** A ring that drains as the Undo runs out, with the seconds left in the middle. */
function UndoRing({ ms, color, text }: { ms: number; color: string; text: string }) {
  const [left] = useState(() => new Animated.Value(1));
  const [secs, setSecs] = useState(Math.ceil(ms / 1000));
  useEffect(() => {
    const run = Animated.timing(left, { toValue: 0, duration: ms, easing: Easing.linear, useNativeDriver: false });
    run.start();
    const started = Date.now();
    const tick = setInterval(() => setSecs(Math.max(1, Math.ceil((ms - (Date.now() - started)) / 1000))), 200);
    return () => {
      run.stop();
      clearInterval(tick);
    };
  }, [left, ms]);
  const offset = left.interpolate({ inputRange: [0, 1], outputRange: [RING_LEN, 0] });
  return (
    <View style={styles.ring} accessible={false}>
      <Svg width={RING} height={RING} style={StyleSheet.absoluteFill}>
        <Circle cx={RING / 2} cy={RING / 2} r={RING_R} stroke="rgba(127,127,127,0.3)" strokeWidth={RING_STROKE} fill="none" />
        <AnimatedCircle
          cx={RING / 2}
          cy={RING / 2}
          r={RING_R}
          stroke={color}
          strokeWidth={RING_STROKE}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${RING_LEN} ${RING_LEN}`}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
        />
      </Svg>
      <Text style={{ fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] }} color={text}>
        {secs}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { width: RING, height: RING, alignItems: 'center', justifyContent: 'center' },
  toast: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.pill,
    maxWidth: 420,
    marginHorizontal: space.lg,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
