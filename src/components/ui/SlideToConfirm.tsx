import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '@/theme';
import { layoutRTL } from '@/lib/i18n';

import { Icon } from './Icon';
import { tap } from './Pressable';
import { Text } from './Text';

const THUMB = 46;
const INSET = 4;
/** Share of the track the thumb must pass before letting go confirms. */
const CONFIRM_AT = 0.85;

/**
 * For a step that can't be taken back: drag the thumb all the way across to
 * confirm. Let go early and it springs home. Screen readers get a plain
 * "activate" action instead of the drag.
 */
export function SlideToConfirm({ label, onConfirm, color }: { label: string; onConfirm: () => void; color?: string }) {
  const { c } = useTheme();
  const tint = color ?? c.danger;
  const [x] = useState(() => new Animated.Value(0));
  const [trackW, setTrackW] = useState(0);
  const travel = Math.max(1, trackW - THUMB - INSET * 2);
  const dir = layoutRTL() ? -1 : 1;
  const done = useRef(false);
  // Read by the gesture handlers, which are made once.
  const live = useRef({ travel, dir, onConfirm });
  useEffect(() => {
    live.current = { travel, dir, onConfirm };
  }, [travel, dir, onConfirm]);

  // eslint-disable-next-line react-hooks/refs -- refs are read in the gesture callbacks, not during render
  const [pan] = useState(() =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !done.current,
        onMoveShouldSetPanResponder: (_, g) => !done.current && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => tap('light'),
        onPanResponderMove: (_, g) => x.setValue(Math.min(live.current.travel, Math.max(0, g.dx * live.current.dir))),
        onPanResponderRelease: (_, g) => {
          const { travel: t, onConfirm: confirm } = live.current;
          const at = Math.max(0, g.dx * live.current.dir);
          if (at >= t * CONFIRM_AT) {
            done.current = true;
            tap('success');
            Animated.timing(x, { toValue: t, duration: 120, useNativeDriver: false }).start(() => confirm());
          } else {
            Animated.spring(x, { toValue: 0, friction: 6, tension: 120, useNativeDriver: false }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start(),
      }),
  );

  return (
    <View
      onLayout={(e) => setTrackW(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'activate' }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'activate' && onConfirm()}
      style={[styles.track, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      {/* Fills in behind the thumb as it travels. */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          layoutRTL() ? { right: 0 } : { left: 0 },
          { backgroundColor: tint, width: Animated.add(x, THUMB + INSET * 2), opacity: x.interpolate({ inputRange: [0, travel], outputRange: [0.25, 1] }) },
        ]}
      />
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center, { opacity: x.interpolate({ inputRange: [0, travel * 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
        <Text variant="bodyStrong" color={tint} style={{ paddingStart: THUMB + INSET * 2, paddingEnd: 12 }} numberOfLines={1}>
          {label}
        </Text>
      </Animated.View>
      <Animated.View {...pan.panHandlers} style={[styles.thumb, { backgroundColor: tint, transform: [{ translateX: Animated.multiply(x, dir) }] }]}>
        <Icon name={layoutRTL() ? 'chevron-back' : 'chevron-forward'} size={22} color="#fff" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  track: { height: THUMB + INSET * 2, borderRadius: radius.pill, borderWidth: 1, padding: INSET, overflow: 'hidden', justifyContent: 'center' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: radius.pill },
  center: { alignItems: 'center', justifyContent: 'center' },
  thumb: { width: THUMB, height: THUMB, borderRadius: THUMB / 2, alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-start' },
});
