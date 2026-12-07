import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Rect, Stop } from 'react-native-svg';

import { Icon, Press, Text } from '@/components/ui';
import { pick } from '@/features/nudges/messages';
import { useTopInset } from '@/hooks/useTopInset';
import { t, tk } from '@/lib/i18n';

import { OB_FONTS } from './fonts';

/** Each slide has its own bold colour: light centre, strong middle, deep edge. */
const SLIDES = [
  { key: 'plan', glow: ['#3FD68A', '#14965A', '#0B3D2A'], title: [tk('Remember it.'), tk('Start it.')], body: tk('Plans, habits and reminders in one place, so nothing slips.') },
  { key: 'habits', glow: ['#FFB25C', '#F2541B', '#4A1404'], title: [tk('Small steps.'), tk('Big streaks.')], body: tk('Tick off a few habits each day and watch your streak grow.') },
  { key: 'focus', glow: ['#8FB0FF', '#2F55F0', '#0A1550'], title: [tk('Stuck?'), tk('Just start.')], body: tk('A focus timer and firm nudges for when starting is the hard part.') },
] as const;

const INK = '#111111';
const CARD_SHADOW = { boxShadow: '0px 14px 32px rgba(0,0,0,0.28)' } as const;

/**
 * First thing a new person sees: three swipeable colour slides with a few real
 * pieces of the app floating in them, and a white card with the two ways in.
 */
export function Welcome({ onStart, onRestore, restoring }: { onStart: () => void; onRestore: () => void; restoring: boolean }) {
  const insets = useSafeAreaInsets();
  const top = useTopInset();
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!width) return;
    const p = Math.round(e.nativeEvent.contentOffset.x / width);
    if (p !== page) setPage(Math.max(0, Math.min(SLIDES.length - 1, p)));
  };

  return (
    <View style={{ flex: 1, backgroundColor: SLIDES[page].glow[2] }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onScroll={onScroll} scrollEventThrottle={16} style={StyleSheet.absoluteFill}>
          {SLIDES.map((s, i) => (
            <View key={s.key} style={{ width, flex: 1 }}>
              <Glow id={s.key} colors={s.glow} />
              <View style={{ paddingTop: top + 28, height: 420 + top, paddingHorizontal: 24 }}>{i === 0 ? <PlanHero /> : i === 1 ? <HabitsHero /> : <FocusHero />}</View>
            </View>
          ))}
        </ScrollView>
      )}

      <View pointerEvents="none" style={{ flex: 1 }} />
      <View pointerEvents="none" style={{ paddingHorizontal: 24, paddingBottom: 18 }}>
        <Text style={[styles.headline, OB_FONTS.display]} color="#fff">
          {t(SLIDES[page].title[0])}
          {'\n'}
          {t(SLIDES[page].title[1])}
        </Text>
        <Text style={[styles.body, OB_FONTS.text]} color="rgba(255,255,255,0.86)">
          {t(SLIDES[page].body)}
        </Text>
        <View style={styles.dots}>
          {SLIDES.map((s, i) => (
            <View key={s.key} style={[styles.dot, { width: i === page ? 22 : 6, opacity: i === page ? 1 : 0.4 }]} />
          ))}
        </View>
      </View>

      <View style={[styles.sheet, { marginBottom: Math.max(insets.bottom, 12) }]}>
        <Press onPress={onStart} accessibilityRole="button" style={[styles.btn, { backgroundColor: INK }]}>
          <Text style={[styles.btnText, OB_FONTS.textBold]} color="#fff">
            {t('Get started')}
          </Text>
        </Press>
        <Press onPress={onRestore} disabled={restoring} accessibilityRole="button" style={[styles.btn, styles.btnOutline]}>
          {restoring ? (
            <ActivityIndicator color={INK} />
          ) : (
            <Text style={[styles.btnText, OB_FONTS.textMedium]} color={INK}>
              {t('Restore from a backup')}
            </Text>
          )}
        </Press>
        <Text style={[styles.note, OB_FONTS.text]} color="#8A8A8A">
          {t('No account. Everything stays on this phone.')}
        </Text>
      </View>
    </View>
  );
}

/** Full-bleed radial colour wash, brightest up and to the right. */
export function Glow({ id, colors }: { id: string; colors: readonly [string, string, string] | readonly string[] }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={`ob-${id}`} cx="70%" cy="8%" rx="95%" ry="70%" fx="70%" fy="8%">
          <Stop offset="0" stopColor={colors[0]} />
          <Stop offset="0.42" stopColor={colors[1]} />
          <Stop offset="1" stopColor={colors[2]} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#ob-${id})`} />
    </Svg>
  );
}

function Tilt({ deg, style, children }: { deg: number; style?: object; children: React.ReactNode }) {
  return <View style={[{ position: 'absolute', transform: [{ rotate: `${deg}deg` }] }, CARD_SHADOW, style]}>{children}</View>;
}

function Tick({ on, color }: { on: boolean; color: string }) {
  return (
    <View style={[styles.tick, on ? { backgroundColor: color, borderColor: color } : null]}>{on && <Icon name="checkmark" size={14} color="#fff" />}</View>
  );
}

function PlanHero() {
  const rows = [
    { text: tk('Pack bag for tomorrow'), on: true },
    { text: tk('Drink 2L of water'), on: true },
    { text: tk('Clear inbox to zero'), on: true },
    { text: tk('Call someone you love'), on: false },
  ];
  return (
    <View style={{ flex: 1 }}>
      <Tilt deg={-5} style={[styles.card, { left: 8, top: 6, width: 250, paddingVertical: 12, paddingHorizontal: 16 }]}>
        <Text style={[styles.kicker, OB_FONTS.textBold]} color="#14965A">
          {t('Today · {done} of {total}', { done: 3, total: 4 }).toUpperCase()}
        </Text>
        {rows.map((r, i) => (
          <View key={r.text} style={[styles.row, i < rows.length - 1 && styles.rowLine]}>
            <Tick on={r.on} color="#14965A" />
            <Text numberOfLines={1} style={[{ fontSize: 14, flex: 1 }, OB_FONTS.textMedium, r.on && { textDecorationLine: 'line-through' }]} color={r.on ? '#9A9A9A' : INK}>
              {t(r.text)}
            </Text>
          </View>
        ))}
      </Tilt>
      <Tilt deg={7} style={[styles.card, styles.square, { right: 0, top: 168, backgroundColor: '#FFD43B' }]}>
        <Text style={{ fontSize: 28 }}>🔥</Text>
        <View>
          <Text style={[{ fontSize: 44, lineHeight: 46 }, OB_FONTS.display]} color={INK}>
            12
          </Text>
          <Text style={[{ fontSize: 13 }, OB_FONTS.textBold]} color={INK}>
            {t('day streak')}
          </Text>
        </View>
      </Tilt>
      <Tilt deg={-3} style={[styles.card, { left: 20, top: 226, backgroundColor: INK, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 }]}>
        <Ring size={40} progress={0.65} color="#3FD68A" />
        <View>
          <Text style={[{ fontSize: 22, lineHeight: 24 }, OB_FONTS.display]} color="#fff">
            18:42
          </Text>
          <Text style={[{ fontSize: 12 }, OB_FONTS.textMedium]} color="rgba(255,255,255,0.7)">
            {t('Focus')}
          </Text>
        </View>
      </Tilt>
    </View>
  );
}

function HabitsHero() {
  const habits = [
    { icon: '💧', name: 'Drink 2L of water', color: '#2F6FDB', done: 6 },
    { icon: '📖', name: tk('Read 20 pages'), color: '#7A3FD6', done: 5 },
    { icon: '🏃', name: tk('Exercise'), color: '#F2541B', done: 4 },
  ];
  return (
    <View style={{ flex: 1 }}>
      <Tilt deg={4} style={[styles.card, { left: 14, top: 20, width: 268, paddingVertical: 10, paddingHorizontal: 14 }]}>
        {habits.map((h, i) => (
          <View key={h.name} style={[styles.row, { paddingVertical: 10 }, i < habits.length - 1 && styles.rowLine]}>
            <View style={[styles.emoji, { backgroundColor: h.color }]}>
              <Text style={{ fontSize: 16 }}>{h.icon}</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Text numberOfLines={1} style={[{ fontSize: 14 }, OB_FONTS.textMedium]} color={INK}>
                {t(h.name)}
              </Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {Array.from({ length: 7 }, (_, d) => (
                  <View key={d} style={{ width: 18, height: 6, borderRadius: 3, backgroundColor: d < h.done ? h.color : '#E6E6E6' }} />
                ))}
              </View>
            </View>
          </View>
        ))}
      </Tilt>
      <Tilt deg={-8} style={[styles.card, styles.square, { right: 6, top: 210, width: 136, height: 136, backgroundColor: INK }]}>
        <Text style={{ fontSize: 28 }}>🔥</Text>
        <View>
          <Text style={[{ fontSize: 44, lineHeight: 46 }, OB_FONTS.display]} color="#FFB25C">
            30
          </Text>
          <Text style={[{ fontSize: 13 }, OB_FONTS.textBold]} color="#fff">
            {t('day streak')}
          </Text>
        </View>
      </Tilt>
      <Tilt deg={6} style={[styles.card, { left: 36, top: 252, backgroundColor: '#C6FF3D', paddingVertical: 10, paddingHorizontal: 14, flexDirection: 'row', gap: 8, alignItems: 'center' }]}>
        <Icon name="checkmark-circle" size={20} color={INK} />
        <Text style={[{ fontSize: 15 }, OB_FONTS.textBold]} color={INK}>
          {t('Today · {done} of {total}', { done: 3, total: 3 })}
        </Text>
      </Tilt>
    </View>
  );
}

function FocusHero() {
  return (
    <View style={{ flex: 1 }}>
      <Tilt deg={-4} style={[styles.card, { left: 10, top: 10, width: 214, height: 214, borderRadius: 32, backgroundColor: INK, alignItems: 'center', justifyContent: 'center' }]}>
        <Ring size={168} progress={0.72} color="#8FB0FF" stroke={12} />
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={[{ fontSize: 42, lineHeight: 46 }, OB_FONTS.display]} color="#fff">
            25:00
          </Text>
          <Text style={[{ fontSize: 13 }, OB_FONTS.textMedium]} color="rgba(255,255,255,0.7)">
            {t('Focus')}
          </Text>
        </View>
      </Tilt>
      <Tilt deg={5} style={[styles.card, { right: 0, left: 70, top: 244, paddingVertical: 12, paddingHorizontal: 14, flexDirection: 'row', gap: 10, alignItems: 'center' }]}>
        <View style={[styles.emoji, { backgroundColor: '#14965A', borderRadius: 9 }]}>
          <Icon name="checkmark" size={18} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[{ fontSize: 12 }, OB_FONTS.textBold]} color="#8A8A8A">
            {t('Do It').toUpperCase()}
          </Text>
          <Text numberOfLines={2} style={[{ fontSize: 14, lineHeight: 18 }, OB_FONTS.textMedium]} color={INK}>
            {pick('overdue', 'savage', 'onboarding')}
          </Text>
        </View>
      </Tilt>
    </View>
  );
}

function Ring({ size, progress, color, stroke = 5 }: { size: number; progress: number; color: string; stroke?: number }) {
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.16)" strokeWidth={stroke} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={color}
        strokeWidth={stroke}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${len} ${len}`}
        strokeDashoffset={len * (1 - progress)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

const styles = StyleSheet.create({
  headline: { fontSize: 46, lineHeight: 47, letterSpacing: -1.6, fontWeight: '800' },
  body: { fontSize: 16, lineHeight: 22, marginTop: 10, maxWidth: 360 },
  dots: { flexDirection: 'row', gap: 6, marginTop: 16 },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#fff' },
  sheet: { marginHorizontal: 12, backgroundColor: '#fff', borderRadius: 32, padding: 18, paddingBottom: 14, gap: 10 },
  btn: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
  btnOutline: { borderWidth: 1.5, borderColor: '#E2E2E2' },
  btnText: { fontSize: 17 },
  note: { fontSize: 12, textAlign: 'center', marginTop: 2 },
  card: { backgroundColor: '#fff', borderRadius: 22 },
  square: { width: 124, height: 124, padding: 14, justifyContent: 'space-between' },
  kicker: { fontSize: 11, letterSpacing: 0.6, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: '#EFEFEF' },
  tick: { width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: '#CFCFCF', alignItems: 'center', justifyContent: 'center' },
  emoji: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
