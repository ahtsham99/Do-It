import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Card, Glyph, Icon, Press, SwipeToDelete, Text, showToast, tap } from '@/components/ui';
import { deleteHabitWithUndo } from '@/features/delete/deleteWithUndo';
import { TimerRing } from '@/features/focus/TimerRing';
import { randomLine } from '@/features/nudges/messages';
import { range, startOfWeek, todayKey, weekdayLetter, weekdayShort } from '@/lib/dates';
import { countFor, setHabitDay, stepHabit } from '@/store/actions/habits';
import { useSettings } from '@/store/hooks';
import type { Habit } from '@/store/types';
import { space, textOn, useTheme } from '@/theme';

import { bestHabitStreak, habitStreak, streakLabel, weekCount } from './logic';
import { t } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';

/** Tick a habit for a day, with a cheer when it's today. */
export function tickHabit(habit: Habit, day: string, tone: Parameters<typeof randomLine>[1], weekStartsOn: 0 | 1) {
  const wasDone = habit.history.includes(day);
  tap(wasDone ? 'light' : 'success');
  if (stepHabit(habit, day) && day === todayKey()) {
    const s = habitStreak({ ...habit, history: [...habit.history, day] }, day, weekStartsOn);
    showToast(s > 1 ? `${t('{length} in a row.', { length: streakLabel(habit, s) })} ${randomLine('done', tone)}` : randomLine('done', tone), 'flame');
  }
}

/** Ring with the habit's emoji; fills as you go (counted habits) and when done today. */
export function HabitRing({ habit, size = 64, onPress }: { habit: Habit; size?: number; onPress?: () => void }) {
  const { c, paint } = useTheme();
  const color = paint(habit.color);
  const today = todayKey();
  const done = habit.history.includes(today);
  const target = Math.max(1, habit.perDay ?? 1);
  const count = countFor(habit, today);
  return (
    <Press
      haptic={false}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityState={{ checked: done }}
      accessibilityLabel={target > 1 ? t('{name}: {count} of {target}. Tap to add one', { name: habit.name, count, target }) : t('Tick {name}', { name: habit.name })}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <TimerRing size={size} stroke={3} progress={target > 1 ? count / target : done ? 1 : 0} color={color}>
        <View style={{ width: size - 6, height: size - 6, borderRadius: size, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? c.accentSoft : c.surface }}>
          <Glyph value={habit.icon} size={size * 0.42} color={color} />
        </View>
      </TimerRing>
      {done && (
        <View style={[styles.badge, { backgroundColor: color, borderColor: c.surface }]}>
          <Icon name="checkmark" size={11} color={textOn(color)} />
        </View>
      )}
    </Press>
  );
}

/** `tour`: this is the habit the app tour points at (the first one). */
export function HabitCard({ habit, tour }: { habit: Habit; tour?: boolean }) {
  const { c } = useTheme();
  const { weekStartsOn, tone } = useSettings();
  const today = todayKey();
  const streak = habitStreak(habit, today, weekStartsOn);
  const best = Math.max(streak, bestHabitStreak(habit, weekStartsOn));
  const days = range(startOfWeek(today, weekStartsOn), 7);
  const open = () => router.push({ pathname: '/habit', params: { id: habit.id } });
  const facts = [
    (habit.perDay ?? 1) > 1 ? t('{count}/{perDay} today · ', { count: countFor(habit, today), perDay: habit.perDay }).replace(/ · $/, '') : '',
    streak > 0 ? t('{length} in a row', { length: streakLabel(habit, streak) }) : t('No streak yet'),
    // Only when there's a better one to beat; on your best streak it would say the same thing twice.
    best > streak ? t('best {n}', { n: best }) : '',
    habit.frequency === 'weekly' ? t('{count}/{target} this week', { count: weekCount(habit, today, weekStartsOn), target: habit.timesPerWeek }) : '',
  ];
  // A long line breaks between two facts, never inside one ("best / 13").
  const status = facts.filter(Boolean).map((f) => f.replace(/ /g, '\u00A0')).join(' · ');

  return (
    <SwipeToDelete onDelete={() => deleteHabitWithUndo(habit)}>
    <Card style={{ gap: space.sm, paddingVertical: space.sm + 2 }}>
      <View style={styles.top}>
        {tour ? (
          <TourSpot id="habits.tick">
            <HabitRing habit={habit} size={40} onPress={() => tickHabit(habit, today, tone, weekStartsOn)} />
          </TourSpot>
        ) : (
          <HabitRing habit={habit} size={40} onPress={() => tickHabit(habit, today, tone, weekStartsOn)} />
        )}
        <Press haptic={false} onPress={open} style={{ flex: 1, gap: 3 }}>
          <Text variant="heading" numberOfLines={1} style={{ fontSize: 16 }}>
            {habit.name}
          </Text>
          <Text variant="small" tone="muted" numberOfLines={2} style={{ fontSize: 13 }}>
            {status}
          </Text>
        </Press>
        <Press onPress={open} hitSlop={12} accessibilityLabel={t('Edit {name}', { name: habit.name })} style={{ padding: 4 }}>
          <Icon name="ellipsis-horizontal" size={22} color={c.textMuted} />
        </Press>
      </View>
      <View style={styles.week}>
        {days.map((d) => {
          const hit = habit.history.includes(d);
          const future = d > today;
          return (
            <Press
              key={d}
              haptic={false}
              disabled={future}
              onPress={() => (d === today ? tickHabit(habit, d, tone, weekStartsOn) : setHabitDay(habit, d, !hit))}
              accessibilityLabel={`${weekdayShort(d)} ${hit ? t('done') : t('not done')}`}
              style={[
                styles.day,
                {
                  // Ticked days use the app's one accent; the habit's own colour stays on its icon.
                  borderColor: hit ? c.accent : d === today ? c.text : c.outline,
                  backgroundColor: hit ? c.accent : 'transparent',
                  opacity: future ? 0.45 : 1,
                },
              ]}>
              <Text style={{ fontSize: 12, fontWeight: d === today ? '700' : '500' }} color={hit ? c.accentText : d === today ? c.text : c.textMuted}>
                {weekdayLetter(d)}
              </Text>
            </Press>
          );
        })}
      </View>
    </Card>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  day: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
