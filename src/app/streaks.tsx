import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Card, Glyph, Press, Screen, Section, Text } from '@/components/ui';
import { bestHabitStreak, habitStreak, streakLabel } from '@/features/habits/logic';
import { StreakFlame, landStyle, useStreakFlare } from '@/features/nudges/StreakFlame';
import { useNudges } from '@/features/nudges/useNudges';
import { hasStreakGrace, longestStreak } from '@/store/actions/stats';
import { addDays, diffDays, fromKey, range, startOfWeek, weekdayLetters } from '@/lib/dates';
import { HistoryGrid } from '@/features/habits/HistoryGrid';
import { HISTORY_RANGES, type HistoryRange } from '@/features/habits/historyRanges';
import { RangePicker } from '@/features/habits/RangePicker';
import type { Habit } from '@/store/types';
import { useHabits, useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';
import { SERIF, space, useTheme } from '@/theme';
import { t, tn } from '@/lib/i18n';


const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Your streak: how many days in a row you've shown up. */
export default function StreaksScreen() {
  const { c, paint } = useTheme();
  const n = useNudges();
  // Flame flares, day lands: on open, and again on every tap.
  const { flare, embers, land, play } = useStreakFlare();
  useEffect(() => {
    land.setValue(0);
    const id = setTimeout(() => play(), 260); // once the sheet has slid up
    return () => clearTimeout(id);
  }, [land, play]);
  const { weekStartsOn, plan } = useSettings();
  const grace = hasStreakGrace(plan);
  const stats = useStore((s) => s.stats);
  const habits = useHabits();
  const active = new Set(stats.activeDays);
  const [r, setR] = useState<HistoryRange>('1M');
  // Max = since your first active day.
  const weeks =
    r === 'Max'
      ? Math.max(5, Math.ceil((diffDays([...stats.activeDays].sort()[0] ?? n.today, n.today) + 1) / 7) + 1)
      : HISTORY_RANGES.find((x) => x.id === r)!.weeks;
  const first = addDays(startOfWeek(n.today, weekStartsOn), -(weeks - 1) * 7);
  const inRange = useMemo(() => {
    // Count from the day you started, not from before you had the app (a new
    // user sees 1/1, not 1/32).
    const started = [...stats.activeDays, ...stats.plannedDays].filter((d) => d <= n.today).sort()[0] ?? n.today;
    const days = diffDays(started > first ? started : first, n.today) + 1;
    const act = stats.activeDays.filter((d) => d >= first && d <= n.today).sort();
    return { days, active: act.length, best: longestStreak(act, grace), planned: stats.plannedDays.filter((d) => d >= first && d <= n.today).length };
  }, [first, n.today, stats.activeDays, stats.plannedDays, grace]);
  // The three numbers share one size, small enough for the longest ("130/365").
  const activeOf = `${inRange.active}/${inRange.days}`;
  const statSize = activeOf.length <= 4 ? 34 : activeOf.length <= 5 ? 28 : 22;
  // The compact grid draws "a habit"; active days are its history.
  const activeAsHabit = { id: 'active', name: t('Active'), icon: '', color: c.accent, frequency: 'daily', timesPerWeek: 1, history: stats.activeDays, createdAt: 0, updatedAt: 0 } as Habit;

  const line = n.activeToday
    ? t('You showed up today. Come back tomorrow to keep it going.')
    : n.streakPaused
      ? t('Plan your day to keep your streak going.')
      : n.streak > 0
      ? t('Tick off one thing or plan your day to keep it going.')
      : t('Plan your day or tick off one thing to start a streak.');

  return (
    <Screen onBack={close} backLabel={t('Back')} title={t('Streak')} contentStyle={styles.content}>
        <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.lg }}>
          <Press accessibilityLabel={t('{streak} day streak', { streak: n.streak })} onPress={() => play()} haptic>
            <View style={{ alignItems: 'center', gap: space.sm }}>
              <StreakFlame size={56} color={c.flame} lit={n.activeToday} flare={flare} embers={embers} idle />
              <Animated.View style={landStyle(land, 36)}>
                <Text style={{ fontFamily: SERIF, fontSize: 88, lineHeight: 92 }}>{n.streak}</Text>
              </Animated.View>
            </View>
          </Press>
          <Text variant="section" color={c.textOnGlow}>
            {tn(n.streak, 'day in a row', 'days in a row')}
          </Text>
          <Text tone="muted" style={{ textAlign: 'center', maxWidth: 300, lineHeight: 23, marginTop: space.sm }}>
            {line}
          </Text>
        </View>

        <RangePicker value={r} onChange={setR} />

        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat label={t('Days active')} value={activeOf} size={statSize} />
          <Stat label={t('Best streak')} value={String(inRange.best)} size={statSize} />
          <Stat label={t('Days planned')} value={String(inRange.planned)} size={statSize} />
        </View>

        <Section title={HISTORY_RANGES.find((x) => x.id === r)!.title}>
          {weeks > 5 ? (
            <Card>
              <HistoryGrid habit={activeAsHabit} weekStartsOn={weekStartsOn} weeks={weeks} />
            </Card>
          ) : (
          <Card style={{ gap: space.sm }}>
            <View style={styles.week}>
              {weekdayLetters(weekStartsOn).map((l, i) => (
                <View key={i} style={styles.cell}>
                  <Text variant="small" tone="faint" style={{ fontSize: 12 }}>
                    {l}
                  </Text>
                </View>
              ))}
            </View>
            {Array.from({ length: weeks }, (_, w) => (
              <View key={w} style={styles.week}>
                {range(addDays(first, w * 7), 7).map((d) => {
                  const on = active.has(d);
                  const future = d > n.today;
                  return (
                    <View key={d} style={styles.cell}>
                      <View
                        accessibilityLabel={`${d}${on ? t(', active') : ''}`}
                        style={[
                          styles.dot,
                          { backgroundColor: on ? c.accent : 'transparent', borderColor: d === n.today ? c.text : on ? c.accent : c.outline, opacity: future ? 0.35 : 1 },
                        ]}>
                        <Text style={{ fontSize: 12 }} color={on ? c.accentText : c.textMuted}>
                          {fromKey(d).getDate()}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </Card>
          )}
        </Section>

        {habits.length > 0 && (
          <Section title={t('Habit streaks')}>
            <Card padded={false} style={{ paddingHorizontal: space.xl - 4 }}>
              {habits.map((h, i) => {
                const s = habitStreak(h, n.today, weekStartsOn);
                return (
                  <View key={h.id} style={[styles.habit, i < habits.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border }]}>
                    <Glyph value={h.icon} size={22} color={paint(h.color)} />
                    <Text style={{ flex: 1, fontSize: 17 }} numberOfLines={1}>
                      {h.name}
                    </Text>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontSize: 17 }}>{streakLabel(h, s)}</Text>
                      <Text variant="small" tone="muted" style={{ fontSize: 12 }}>
                        {t('best {n}', { n: Math.max(s, bestHabitStreak(h, weekStartsOn)) })}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </Card>
          </Section>
        )}
    </Screen>
  );
}

function Stat({ label, value, size }: { label: string; value: string; size: number }) {
  return (
    <Card style={{ flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: space.sm }}>
      <Text style={{ fontFamily: SERIF, fontSize: size, lineHeight: 38 }}>{value}</Text>
      <Text variant="small" tone="muted" style={{ fontSize: 12, textAlign: 'center' }}>
        {label}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' },
  week: { flexDirection: 'row' },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  dot: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  habit: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64 },
});
