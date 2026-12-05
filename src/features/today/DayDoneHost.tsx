import { router } from 'expo-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Animated, Modal, StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon, Press, Text, tap } from '@/components/ui';
import { useNudges } from '@/features/nudges/useNudges';
import { occurrencesOn } from '@/features/tasks/logic';
import { formatDuration } from '@/lib/dates';
import { useSettings, useTasks } from '@/store/hooks';
import { useStore } from '@/store/store';
import { SERIF } from '@/theme';
import { darkFor } from '@/theme/colors';
import { t, tn } from '@/lib/i18n';

import { dayDoneOpen, hideDayDone, subscribeDayDone } from './dayDone';

/**
 * "Day done." — a full-screen moment when the last plan of the day is ticked.
 * Big numbers, small labels, in your night colour. Shown once a day at most.
 */
export function DayDoneHost() {
  const open = useSyncExternalStore(subscribeDayDone, dayDoneOpen, dayDoneOpen);
  const { nightColor, customColor, nightBackground } = useSettings();
  const glow = useMemo(() => darkFor(nightColor, customColor, nightBackground).glow, [nightColor, customColor, nightBackground]);
  const n = useNudges();
  const tasks = useTasks();
  const sessions = useStore((s) => s.sessions);
  const plans = occurrencesOn(tasks, n.today).filter((o) => o.done).length;
  const focused = sessions.filter((x) => x.mode === 'focus' && x.day === n.today && !x.deletedAt).reduce((m, x) => m + x.minutes, 0);

  const [scale] = useState(() => new Animated.Value(0.6));
  const [fade] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!open) return;
    tap('success');
    scale.setValue(0.6);
    fade.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, damping: 11, stiffness: 160 }),
      Animated.timing(fade, { toValue: 1, duration: 450, delay: 120, useNativeDriver: true }),
    ]).start();
  }, [open, scale, fade]);

  const share = () => {
    hideDayDone();
    router.push({ pathname: '/share-day', params: { day: n.today } });
  };

  const stat = (value: string | number, label: string) => (
    <View style={{ alignItems: 'center', minWidth: 76 }}>
      <Text color="#FFFFFF" style={styles.num}>
        {value}
      </Text>
      <Text color="rgba(255,255,255,0.6)" style={{ fontSize: 12, marginTop: 2 }}>
        {label}
      </Text>
    </View>
  );

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={hideDayDone} statusBarTranslucent>
      <View style={[styles.wrap, { backgroundColor: glow[2] }]}>
        {/* A soft glow from the top, in your night colour. */}
        <Svg pointerEvents="none" style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <RadialGradient id="dd" cx="50%" cy="0%" rx="90%" ry="60%">
              <Stop offset="0" stopColor={glow[0]} stopOpacity={0.75} />
              <Stop offset="0.55" stopColor={glow[1]} stopOpacity={0.45} />
              <Stop offset="1" stopColor={glow[2]} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#dd)" />
        </Svg>
        <Animated.View style={[styles.ring, { borderColor: glow[0], transform: [{ scale }] }]}>
          <Icon name="checkmark" size={58} color="#FFFFFF" />
        </Animated.View>
        <Animated.View style={{ opacity: fade, alignItems: 'center', gap: 10 }}>
          <Text color="#FFFFFF" style={styles.title} accessibilityRole="header">
            {t('Day done.')}
          </Text>
          <Text color="rgba(255,255,255,0.75)" style={{ fontSize: 17, textAlign: 'center' }}>
            {n.streak > 1 ? tn(n.streak, 'Every plan ticked. {n} day in a row.', 'Every plan ticked. {n} days in a row.') : t('Every plan ticked.')}
          </Text>
          <View style={styles.stats}>
            {stat(plans, tn(plans, 'plan', 'plans'))}
            {focused > 0 && stat(formatDuration(focused), t('focused'))}
            {stat(n.streak, t('day streak'))}
          </View>
          <Press onPress={share} style={styles.share} accessibilityRole="button">
            <Icon name="share-outline" size={18} color={glow[2]} />
            <Text color={glow[2]} style={{ fontWeight: '600', fontSize: 16 }}>
              {t('Share your day')}
            </Text>
          </Press>
          <Press onPress={hideDayDone} hitSlop={10} accessibilityRole="button" style={{ padding: 8 }}>
            <Text color="rgba(255,255,255,0.65)" style={{ fontSize: 15 }}>
              {t('Close')}
            </Text>
          </Press>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 28, overflow: 'hidden' },
  ring: { width: 132, height: 132, borderRadius: 66, borderWidth: 6, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: SERIF, fontSize: 60, lineHeight: 66, letterSpacing: -1 },
  stats: { flexDirection: 'row', gap: 18, marginTop: 22, marginBottom: 30 },
  num: { fontFamily: SERIF, fontSize: 44, lineHeight: 48 },
  share: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#FFFFFF', borderRadius: 999, paddingVertical: 15, paddingHorizontal: 34, minWidth: 240, justifyContent: 'center' },
});
