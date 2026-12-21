import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';

import { Icon, Text, tap } from '@/components/ui';
import { headed } from '@/features/nudges/messages';
import { t, tk } from '@/lib/i18n';

import { OB_FONTS } from './fonts';

/** The same plan, getting firmer as the day goes on and it still isn't done. */
const NUDGES = [
  { time: '09:00', tone: tk('Gentle'), color: '#3FD68A', body: 'It’s time for:' },
  { time: '13:00', tone: tk('Firm'), color: '#FFB25C', body: 'You said you’d do this. Keep your word to yourself.' },
  { time: '18:00', tone: tk('Relentless'), color: '#FF5A4E', body: 'Putting it off is how it gets forgotten. Do it now.' },
] as const;

const STEP_MS = 650;

/**
 * Three Lock Screen nudges for the same plan that drop in one after another
 * once the slide has settled: gentle in the morning, firm at lunch, and a
 * relentless one in the evening that gives a little shake.
 */
export function NudgeStack({ active, reduce }: { active: boolean; reduce: boolean }) {
  const p = [useSharedValue(reduce ? 1 : 0), useSharedValue(reduce ? 1 : 0), useSharedValue(reduce ? 1 : 0)];
  const shake = useSharedValue(0);
  const [a, b, c] = p;

  useEffect(() => {
    if (!active) return;
    for (const v of [a, b, c]) cancelAnimation(v);
    cancelAnimation(shake);
    if (reduce) {
      for (const v of [a, b, c]) v.set(1);
      return;
    }
    [a, b, c].forEach((v, i) => {
      v.set(0);
      v.set(withDelay(250 + i * STEP_MS, withSpring(1, { damping: 16, stiffness: 170, mass: 0.9 })));
    });
    const timers = [0, 1, 2].map((i) => setTimeout(() => tap(i === 2 ? 'medium' : 'light'), 250 + i * STEP_MS));
    shake.set(0);
    shake.set(
      withDelay(
        250 + 2 * STEP_MS + 260,
        withSequence(
          withTiming(1, { duration: 60 }),
          withTiming(-1, { duration: 90 }),
          withTiming(0.7, { duration: 80 }),
          withTiming(-0.4, { duration: 80 }),
          withTiming(0, { duration: 90, easing: Easing.out(Easing.quad) }),
        ),
      ),
    );
    return () => timers.forEach(clearTimeout);
  }, [active, reduce, a, b, c, shake]);

  return (
    <View style={styles.wrap}>
      {NUDGES.map((n, i) => (
        <Nudge key={n.time} n={n} p={p[i]} shake={i === 2 ? shake : undefined} />
      ))}
    </View>
  );
}

function Nudge({ n, p, shake }: { n: (typeof NUDGES)[number]; p: SharedValue<number>; shake?: SharedValue<number> }) {
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.value, [0, 0.5, 1], [0, 1, 1], 'clamp'),
    transform: [
      { translateY: interpolate(p.value, [0, 1], [-34, 0]) },
      { scale: interpolate(p.value, [0, 1], [0.94, 1]) },
      { translateX: (shake?.value ?? 0) * 7 },
      { rotate: `${(shake?.value ?? 0) * 1.2}deg` },
    ],
  }));
  // Same layout as the real notification: "It’s time for:" leads into the plan's name.
  const { title, body } = headed(t('Answer emails'), t(n.body));
  return (
    <Animated.View style={[styles.card, style]}>
      <View style={styles.icon}>
        <Icon name="checkmark" size={16} color="#fff" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.top}>
          <Text numberOfLines={1} style={[styles.title, OB_FONTS.textBold]} color="#111">
            {title}
          </Text>
          <Text style={[styles.time, OB_FONTS.textMedium]} color="#6B6B6B">
            {n.time}
          </Text>
        </View>
        <Text numberOfLines={2} style={[styles.body, OB_FONTS.text]} color="#2A2A2A">
          {body}
        </Text>
        <View style={[styles.tone, { backgroundColor: n.color }]}>
          <Text style={[styles.toneText, OB_FONTS.textBold]} color="#111">
            {t(n.tone)}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10, paddingTop: 6 },
  card: {
    flexDirection: 'row',
    gap: 11,
    padding: 13,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.94)',
    // Shadow tinted with the slide's violet, not grey.
    boxShadow: '0px 12px 28px rgba(28,8,70,0.45)',
  },
  icon: { width: 34, height: 34, borderRadius: 9, backgroundColor: '#EF8A3B', alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 15 },
  time: { fontSize: 13, fontVariant: ['tabular-nums'] },
  body: { fontSize: 14, lineHeight: 19 },
  tone: { alignSelf: 'flex-start', marginTop: 5, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  toneText: { fontSize: 13 },
});
