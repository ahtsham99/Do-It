import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, Icon, Press, Section, Text } from '@/components/ui';
import { GoalCard } from '@/features/goals/GoalCard';
import { HistoryGrid } from '@/features/habits/HistoryGrid';
import { HISTORY_RANGES, weeksFor, type HistoryRange } from '@/features/habits/historyRanges';
import { RangePicker } from '@/features/habits/RangePicker';
import { WeekGrid } from '@/features/habits/WeekGrid';
import { missedWeek } from '@/features/nudges/missedWeek';
import { useNudges } from '@/features/nudges/useNudges';
import { occurrencesInRange } from '@/features/tasks/logic';
import { addDays, formatDay, range, weekdayShort } from '@/lib/dates';
import { useGoals, useHabits, useReminders, useSettings, useTasks } from '@/store/hooks';
import type { Habit } from '@/store/types';
import { useStore } from '@/store/store';
import { SERIF, radius, space, useTheme } from '@/theme';
import { t, tn } from '@/lib/i18n';


/** Your progress: streak, the last 7 days, habits, focus and goals. */
export function StatsView() {
  const { c } = useTheme();
  const n = useNudges();
  const tasks = useTasks();
  const habits = useHabits();
  const goals = useGoals();
  const reminders = useReminders();
  const sessions = useStore((s) => s.sessions);
  const activeDays = useStore((s) => s.stats.activeDays);
  const { weekStartsOn } = useSettings();
  const [yearHabit, setYearHabit] = useState<Habit | null>(null);
  const [histRange, setHistRange] = useState<HistoryRange>('6M');
  const openHistory = () => router.push({ pathname: '/history', params: { range: histRange } });

  const week = useMemo(() => {
    const start = addDays(n.today, -6);
    const days = range(start, 7);
    const occ = occurrencesInRange(tasks, start, 7);
    const focus = sessions.filter((x) => x.mode === 'focus' && !x.deletedAt && x.day >= start && x.day <= n.today);
    const perDay = days.map((d) => focus.filter((x) => x.day === d).reduce((m, x) => m + x.minutes, 0));
    const startMs = new Date(`${start}T00:00:00`).getTime();
    return {
      days,
      planned: occ.length,
      planDone: occ.filter((o) => o.done).length,
      focusMin: perDay.reduce((a, b) => a + b, 0),
      perDay,
      checkIns: habits.reduce((m, h) => m + h.history.filter((d) => d >= start && d <= n.today).length, 0),
      remindersDone: reminders.filter((r) => r.done && (r.doneAt ?? 0) >= startMs).length,
    };
  }, [n.today, tasks, sessions, habits, reminders]);

  const active = new Set(activeDays);
  const last14 = range(addDays(n.today, -13), 14);
  const maxMin = Math.max(30, ...week.perDay);
  const fmtMin = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`);
  const recent = useMemo(() => sessions.filter((x) => x.mode === 'focus' && !x.deletedAt).slice(-5).reverse(), [sessions]);
  const achieved = goals.filter((g) => g.completedAt).length;
  const inProgress = goals.filter((g) => !g.completedAt);

  return (
    <>
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: SERIF, fontSize: 46, lineHeight: 50, letterSpacing: -0.8 }}>{t('Your progress')}</Text>
        <Text variant="small" tone="muted">
          {t('The last 7 days')}
        </Text>
      </View>

      {/* Streak */}
      <Press haptic={false} onPress={() => router.push('/streaks')}>
        <Card style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon name={n.activeToday ? 'flame' : 'flame-outline'} size={30} color={c.flame} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 48 }}>
                {n.streak}
                <Text variant="caption" tone="muted" style={{ textTransform: 'uppercase', fontSize: 11, letterSpacing: 1.2 }}>
                  {'  '}
                  {t('day streak')}
                </Text>
              </Text>
              <Text variant="small" tone="muted">
                {t('Best {bestStreak}', { bestStreak: n.bestStreak })} · {tn(activeDays.length, '{n} day active in total', '{n} days active in total')}
              </Text>
            </View>
            <Icon name="chevron-forward" size={18} color={c.textFaint} />
          </View>
          <View style={styles.dots}>
            {last14.map((d) => (
              <View key={d} style={[styles.day, { backgroundColor: active.has(d) ? c.accent : c.surfaceAlt, borderColor: d === n.today ? c.textMuted : 'transparent' }]} />
            ))}
          </View>
        </Card>
      </Press>

      {/* This week */}
      <View style={styles.grid}>
        <Stat value={`${week.planDone}/${week.planned}`} label={t('Plans done')} icon="calendar-outline" />
        <Stat value={fmtMin(week.focusMin)} label={t('Focused')} icon="timer-outline" onPress={() => router.push('/focus')} />
        <Stat value={String(week.checkIns)} label={t('Habit check-ins')} icon="flame-outline" onPress={() => router.push('/habits')} />
        <Stat value={String(week.remindersDone)} label={t('Reminders done')} icon="alarm-outline" onPress={() => router.push('/reminders')} />
      </View>

      <MissedCard />


      {habits.length > 0 && (
        <Section title={t('Habits')}>
          <WeekGrid habits={habits} weekStartsOn={weekStartsOn} />
        </Section>
      )}

      {habits.length > 0 && (
        <Section
          title={HISTORY_RANGES.find((r) => r.id === histRange)!.title}
          right={
            <Press onPress={openHistory} hitSlop={10}>
              <Text variant="small" color={c.accent} style={{ fontWeight: '600' }}>
                {t('See all ›')}
              </Text>
            </Press>
          }>
          <Card style={{ gap: space.md }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              {habits.map((h) => {
                const on = (yearHabit ?? habits[0]).id === h.id;
                return (
                  <Press key={h.id} onPress={() => setYearHabit(h)} style={[styles.chip, { backgroundColor: on ? c.accent : c.surfaceAlt }]}>
                    <Text variant="small" color={on ? c.accentText : c.text} style={{ fontWeight: '600' }}>
                      {h.icon} {h.name}
                    </Text>
                  </Press>
                );
              })}
            </ScrollView>
            <Press haptic={false} onPress={openHistory} accessibilityLabel={t('Open habit history')}>
              <HistoryGrid habit={habits.find((h) => h.id === (yearHabit ?? habits[0]).id) ?? habits[0]} weekStartsOn={weekStartsOn} weeks={weeksFor(histRange, habits, n.today)} />
            </Press>
            <RangePicker value={histRange} onChange={setHistRange} />
          </Card>
        </Section>
      )}

      {/* Focus by day */}
      <Section title={t('Focus by day')}>
        <Card style={{ gap: space.sm }}>
          <View style={styles.bars}>
            {week.perDay.map((m, i) => (
              <View key={week.days[i]} style={styles.barCol}>
                <View style={{ height: `${Math.max(4, (m / maxMin) * 100)}%`, width: '62%', borderRadius: 6, backgroundColor: m ? c.accent : c.surfaceAlt }} />
              </View>
            ))}
          </View>
          <View style={{ flexDirection: 'row' }}>
            {week.days.map((d) => (
              <Text key={d} variant="small" tone={d === n.today ? 'default' : 'muted'} style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: d === n.today ? '700' : '400' }}>
                {weekdayShort(d).slice(0, 1)}
              </Text>
            ))}
          </View>
        </Card>
      </Section>

      {recent.length > 0 && (
        <Section title={t('Recent focus sessions')}>
          <Card padded={false} style={{ paddingHorizontal: space.xl - 4 }}>
            {recent.map((x, i) => (
              <Press
                key={x.id}
                haptic={false}
                disabled={!x.taskId}
                onPress={() => x.taskId && router.push({ pathname: '/task', params: { id: x.taskId } })}
                style={[styles.session, i < recent.length - 1 && { borderBottomWidth: 1, borderBottomColor: c.border }]}>
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1}>{x.label || t('Focus session')}</Text>
                  <Text variant="small" tone="muted">
                    {formatDay(x.day)}
                    {x.completed ? '' : t(' · ended early')}
                  </Text>
                </View>
                <Text style={{ fontFamily: SERIF, fontSize: 24 }}>{x.minutes}m</Text>
              </Press>
            ))}
          </Card>
        </Section>
      )}

      {goals.length > 0 && (
        <Section title={`${t('Goals')} · ${t('{n} in progress', { n: inProgress.length })}${achieved ? ` · ${t('{n} achieved', { n: achieved })}` : ''}`}>
          <View style={{ gap: space.sm }}>
            {inProgress.slice(0, 3).map((g) => (
              <GoalCard key={g.id} goal={g} compact />
            ))}
          </View>
        </Section>
      )}
    </>
  );
}

/**
 * Missed plans this week (the ones you owned with swipe left → Missed), against
 * last week, with a nudge to do better. Shown even at 0 so people learn it's there.
 */
function MissedCard() {
  const { c, dark } = useTheme();
  const tasks = useTasks();
  const n = useNudges();
  const m = useMemo(() => missedWeek(tasks, n.today), [tasks, n.today]);
  const miss = dark ? '#FF9F0A' : '#FF9500';
  const diff = m.thisWeek - m.lastWeek;
  const line =
    m.thisWeek === 0
      ? m.lastWeek > 0
        ? t('Nothing missed this week. You kept your word to yourself.')
        : t('Didn’t do a plan? Swipe it left and tap Missed. Owning it is how you get better.')
      : diff < 0
        ? tn(-diff, '{n} fewer than last week. That’s discipline growing.', '{n} fewer than last week. That’s discipline growing.')
        : diff > 0
          ? tn(diff, '{n} more than last week. Plan fewer, and do every one.', '{n} more than last week. Plan fewer, and do every one.')
          : t('Same as last week. Aim for one fewer.');
  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        {/* Nothing missed is good news: a calm tick, not a warning ✕. */}
        <View style={[styles.missIcon, { backgroundColor: m.thisWeek === 0 ? c.accent : miss }]}>
          <Icon name={m.thisWeek === 0 ? 'checkmark' : 'close'} size={18} color={m.thisWeek === 0 ? c.accentText : '#fff'} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: SERIF, fontSize: 34, lineHeight: 40 }}>
            {m.thisWeek}
            <Text variant="caption" tone="muted" style={{ textTransform: 'uppercase', fontSize: 11, letterSpacing: 1.2 }}>
              {'  '}
              {tn(m.thisWeek, 'plan missed this week', 'plans missed this week')}
            </Text>
          </Text>
          <Text variant="small" tone="muted">
            {t('Last week: {n}', { n: m.lastWeek })}
          </Text>
        </View>
      </View>
      <Text variant="small">{line}</Text>
      {m.items.slice(0, 3).map((o) => (
        <Press
          key={`${o.task.id}:${o.day}`}
          haptic={false}
          onPress={() => router.push({ pathname: '/task', params: { id: o.task.id, day: o.day } })}
          style={[styles.missRow, { borderTopColor: c.border }]}>
          <Text numberOfLines={1} style={{ flex: 1 }}>
            {o.task.title}
          </Text>
          <Text variant="small" tone="muted">
            {formatDay(o.day)}
          </Text>
        </Press>
      ))}
    </Card>
  );
}

function Stat({ value, label, icon, onPress }: { value: string; label: string; icon: React.ComponentProps<typeof Icon>['name']; onPress?: () => void }) {
  const { c } = useTheme();
  const body = (
    <Card style={{ gap: 2, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg }}>
      <Icon name={icon} size={16} color={c.accent} />
      <Text style={{ fontFamily: SERIF, fontSize: 34, lineHeight: 40 }}>{value}</Text>
      <Text variant="small" tone="muted" style={{ fontSize: 13 }}>
        {label}
      </Text>
    </Card>
  );
  return (
    <View style={{ width: '48.5%' }}>
      {onPress ? (
        <Press haptic={false} onPress={onPress}>
          {body}
        </Press>
      ) : (
        body
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  session: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 62 },
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  chip: { height: 32, paddingHorizontal: 12, borderRadius: 16, justifyContent: 'center' },
  bars: { height: 90, flexDirection: 'row', alignItems: 'flex-end' },
  missIcon: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  missRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingTop: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  barCol: { flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' },
});
