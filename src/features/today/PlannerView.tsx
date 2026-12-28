import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Empty, Icon, IconButton, Press, Section, Segmented, Text, showDialog, showToast, type IconName } from '@/components/ui';
import { useWide } from '@/hooks/useWide';
import { CountdownStack } from '@/features/countdowns/CountdownStack';
import { FocusNowCard } from '@/features/focus/FocusNowCard';
import { GoalCard } from '@/features/goals/GoalCard';
import { HabitRing, tickHabit } from '@/features/habits/HabitCard';
import { habitStreak } from '@/features/habits/logic';
import { countFor } from '@/store/actions/habits';
import { useNudges } from '@/features/nudges/useNudges';
import { isOpen, occurrencesInRange, occurrencesOn } from '@/features/tasks/logic';
import { missedWeek } from '@/features/nudges/missedWeek';
import { MonthGrid } from '@/features/tasks/MonthGrid';
import { QuickAdd } from '@/features/tasks/QuickAdd';
import { WeekStrip } from '@/features/tasks/WeekStrip';
import { DayPlan } from '@/features/today/DayPlan';
import { setDisplay, useDisplay } from '@/features/today/display';
import { DisplaySheet } from '@/features/today/DisplaySheet';
import { WeekView } from '@/features/today/WeekView';
import { FromEarlier } from '@/features/today/FromEarlier';
import { NudgeStrip, type Nudge } from '@/features/today/NudgeStrip';
import { StatCard } from '@/features/today/StatCard';
import { BrandRow } from '@/features/today/BrandRow';
import { DueBell } from '@/features/today/DueBell';
import { addDays, addMonths, diffDays, formatDay, fromKey, monthName, range, startOfWeek, type DayKey } from '@/lib/dates';
import { isUpcoming, sortCountdowns } from '@/features/countdowns/logic';
import { useCountdowns, useGoals, useHabits, useSettings, useTasks } from '@/store/hooks';
import { moveToDay, restoreDates } from '@/store/actions/tasks';
import { useStore } from '@/store/store';
import { SERIF, space, useTheme } from '@/theme';

import { ChargeBar } from './ChargeBar';
import { titleSize } from './titleSize';
import { t, locale, tn } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';
import { clearSpotlight, getSpotlight, subscribeSpotlight } from '@/features/spotlight/spotlight';
import { useQuick } from '@/features/tabbar/quick';
import { useScreenBarTitle } from '@/components/ui/Screen';
import { FoldableWeek } from '@/features/today/FoldableWeek';

/** Big day title: Today / Tomorrow / Yesterday, or the weekday. */
function dayTitle(day: DayKey, today: DayKey) {
  const d = diffDays(today, day);
  if (d === 0) return t('Today');
  if (d === 1) return t('Tomorrow');
  if (d === -1) return t('Yesterday');
  return new Intl.DateTimeFormat(locale(), { weekday: 'long' }).format(fromKey(day));
}

/**
 * Today is a daily planner first: pick a day, see its plan as a timeline, add
 * to it in one line. Habits, goals and countdowns follow underneath.
 */
/** The daily planner: pick a day, see its plan as a timeline, add in one line. */
export function PlannerView({ onStats }: { onStats: () => void }) {
  const { c } = useTheme();
  const n = useNudges();
  const { tone, weekStartsOn, use24h } = useSettings();
  const tasks = useTasks();
  const habits = useHabits();
  const countdowns = useCountdowns();
  const activeGoals = useGoals().filter((g) => !g.completedAt);
  const sessions = useStore((s) => s.sessions);
  const timerIdle = useStore((s) => s.timer.status === 'idle');

  const [day, setDay] = useState<DayKey>(n.today);
  const [monthOpen, setMonthOpen] = useState(false);
  const display = useDisplay();
  const [sheet, setSheet] = useState(false);
  // Open foldable: Today is a calendar in two columns (the month always shows on the right, so no Month layout).
  const wide = useWide();
  const layout = wide && display.layout === 'month' ? 'day' : display.layout;
  // A tapped notification shows its plan's day for a moment, even in the week view (without changing the setting).
  const [peek, setPeek] = useState<string | null>(null);
  const span = layout === 'week' && peek !== layout ? 'week' : 'day';
  const setSpan = (v: 'day' | 'week') => {
    setPeek(null);
    if (layout !== 'month') setDisplay({ layout: v });
  };
  // Jump to the day of the plan a tapped notification is about (the row then lights itself up).
  useEffect(() => {
    const go = () => {
      const s = getSpotlight();
      if (s?.kind !== 'task' && s?.kind !== 'day') return;
      setDay(s.day);
      setMonthOpen(false);
      setPeek(layout);
      // A day has nothing to light up, so it's done once we're there.
      if (s.kind === 'day') clearSpotlight(s.seq);
    };
    go();
    return subscribeSpotlight(go);
  }, [layout]);
  const showMonth = !wide && (layout === 'month' || monthOpen);
  const isToday = day === n.today;
  const items = occurrencesOn(tasks, day);
  const done = items.filter((o) => o.done).length;

  const upcoming = sortCountdowns(countdowns.filter((x) => isUpcoming(x, n.today)), n.today);
  const focusToday = sessions.filter((x) => x.mode === 'focus' && x.day === n.today && !x.deletedAt).reduce((m, x) => m + x.minutes, 0);

  // Most important first; only the first shows, as one slim line, and only on today.
  const nudges: Nudge[] = [];
  const tomorrow = addDays(n.today, 1);
  const tomorrowCount = occurrencesOn(tasks, tomorrow).length;
  // In the evening, the most useful thing is to set up tomorrow.
  const planTomorrow: Nudge | null =
    n.now.getHours() >= 17
      ? { key: 'tomorrow', kind: 'accent', icon: 'moon-outline', title: tomorrowCount ? tn(tomorrowCount, 'Plan tomorrow · {n} planned so far', 'Plan tomorrow · {n} planned so far') : t('Plan tomorrow while it’s fresh'), onPress: () => (setSpan('day'), pick(tomorrow)) }
      : null;
  // Due-now plans and reminders show in the pinned banner at the top (DueBanner).
  if (planTomorrow) nudges.push(planTomorrow);
  if (n.streakAtRisk) nudges.push({ key: 'streak', kind: 'warning', icon: 'flame-outline', title: tn(n.streak, 'Keep your {n}-day streak going', 'Keep your {n}-day streak going'), onPress: () => router.push('/streaks') });
  // Owned misses add up: from two in a week, a firm line that opens Your progress.
  const missedThisWeek = isToday ? missedWeek(tasks, n.today).thisWeek : 0;
  if (missedThisWeek >= 2) nudges.push({ key: 'missed', kind: 'warning', icon: 'close-circle-outline', title: tn(missedThisWeek, 'You missed {n} plan this week. Make today count.', 'You missed {n} plans this week. Make today count.'), onPress: onStats });

  // Evening: carry today's unfinished one-off plans over to tomorrow in one tap.
  // (Anything still to come later tonight stays put.)
  const nowHHMM = `${String(n.now.getHours()).padStart(2, '0')}:${String(n.now.getMinutes()).padStart(2, '0')}`;
  const carryOver =
    isToday && n.now.getHours() >= 17 ? items.filter((o) => isOpen(o) && o.task.repeat === 'none' && (!o.task.time || o.task.time <= nowHHMM)) : [];
  const moveUnfinished = () => {
    const moved = moveToDay(
      carryOver.map((o) => o.task.id),
      addDays(n.today, 1),
    );
    showToast(t('Moved {n} to tomorrow', { n: moved.length }), 'arrow-forward-circle-outline', { label: t('Undo'), onPress: () => restoreDates(moved) });
  };

  // "Just five minutes": pick what you're putting off, and Focus opens on it, set to 5:00.
  const startFive = () => {
    const five = (taskId: string) => router.push({ pathname: '/focus', params: { taskId, at: String(Date.now()) } });
    if (n.open.length === 1) return five(n.open[0].task.id);
    showDialog({ title: t('What will you work on?'), actions: n.open.slice(0, 8).map((o) => ({ label: o.task.title, onPress: () => five(o.task.id) })) });
  };

  const swipeWeek = useCallback((dir: 1 | -1) => setDay((d) => addDays(d, 7 * dir)), []);
  const pick = (d: DayKey) => {
    setDay(d);
    setMonthOpen(false);
  };
  // Hold the Today tab → Today or Tomorrow.
  useQuick('planner', (v) => {
    setSpan('day');
    pick(v === 'tomorrow' ? addDays(n.today, 1) : n.today);
  });
  const pickFromStrip = (d: DayKey) => {
    pick(d);
    setSpan('day');
  };
  const step = (dir: 1 | -1) => setDay(showMonth ? addMonths(day, dir) : addDays(day, 7 * dir));
  const [titleW, setTitleW] = useState(220);
  const weekStart = startOfWeek(day, weekStartsOn);
  const weekDays = range(weekStart, 7);
  const weekLabel = (() => {
    const thisWeek = startOfWeek(n.today, weekStartsOn);
    const d = diffDays(thisWeek, weekStart);
    return d === 0 ? t('This week') : d === 7 ? t('Next week') : d === -7 ? t('Last week') : t('Week of {date}', { date: formatDay(weekStart, { relative: false }) });
  })();

  // Shrink the big title so long words (Tomorrow, November, Wednesday) always fit.
  const titleText = showMonth ? monthName(day) : span === 'week' ? weekLabel : dayTitle(day, n.today);
  useScreenBarTitle(titleText);
  const bigTitle = titleSize(titleText, titleW - 24);

  // The one big number: what's done out of what's planned (the day, or the week).
  const weekOcc = span === 'week' ? occurrencesInRange(tasks, weekStart, 7) : [];
  const count = showMonth ? null : span === 'week' ? { done: weekOcc.filter((o) => o.done).length, total: weekOcc.length } : { done, total: items.length };
  // "Monday, 28 December" (or the week's first and last day), and a shorter way to say it.
  const weekEnd = addDays(weekStart, 6);
  const [date, short] =
    span === 'week' && !showMonth
      ? [false, true].map((bare) => `${formatDay(weekStart, { relative: false, bare })} – ${formatDay(weekEnd, { relative: false, bare })}`)
      : [true, false].map((long) => formatDay(day, { relative: false, long }));
  const menu = () =>
    showDialog({
      title: t('More'),
      actions: [
        { label: t('Change view'), onPress: () => setSheet(true) },
        { label: t('Your progress'), onPress: onStats },
        ...(items.length && span === 'day' && !showMonth ? [{ label: t('Share your day'), onPress: () => router.push({ pathname: '/share-day', params: { day } }) }] : []),
      ],
    });

  const header = (
    <>
      <BrandRow
        date={date}
        short={short}
        actions={
          <>
            <DueBell look="glass" />
            <IconButton icon="ellipsis-horizontal" label={t('More')} size={18} diameter={36} onPress={menu} glass />
          </>
        }
      />

      {/* The day (or week, or month) in big type, and the one big number */}
      <View style={styles.titleRow}>
        <Press haptic={false} disabled={layout === 'month' || wide} onPress={() => setMonthOpen(!monthOpen)} onLayout={(e) => setTitleW(e.nativeEvent.layout.width)} accessibilityRole="button" accessibilityLabel={monthOpen ? t('Hide month') : t('Show month')} style={styles.titleBtn}>
          <Text style={{ fontFamily: SERIF, fontSize: bigTitle, lineHeight: bigTitle + 6, letterSpacing: -1, flexShrink: 1 }} numberOfLines={1}>
            {titleText}
          </Text>
          {layout !== 'month' && !wide && <Icon name={monthOpen ? 'chevron-up' : 'chevron-down'} size={18} color={c.outline} />}
        </Press>
        {wide && (
          <View style={styles.span}>
          <Segmented
            options={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
            ]}
            value={span}
            onChange={(v) => setSpan(v)}
          />
          </View>
        )}
        {!isToday && (
          <Press onPress={() => pick(n.today)} style={[styles.todayPill, { backgroundColor: c.accentSoft }]} accessibilityRole="button">
            <Text variant="small" color={c.accentInk} style={{ fontWeight: '600' }}>
              {t('Today')}
            </Text>
          </Press>
        )}
        {/* The week strip swipes between weeks; the week and month views keep their arrows. */}
        {(span === 'week' || showMonth) && (
          <>
            <IconButton icon="chevron-back" label={showMonth ? t('Previous month') : t('Previous week')} size={16} diameter={34} onPress={() => step(-1)} />
            <IconButton icon="chevron-forward" label={showMonth ? t('Next month') : t('Next week')} size={16} diameter={34} onPress={() => step(1)} />
          </>
        )}
        {count && count.total > 0 && (
          <TourSpot id="today.count">
          <Press onPress={onStats} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('{done} of {n} done', { done: count.done, n: count.total }) + ', ' + t('Your progress')} style={styles.count}>
            <Text style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 48, letterSpacing: -0.5 }}>
              {count.done}
              <Text style={{ fontFamily: SERIF, fontSize: 26, lineHeight: 30 }} color={c.textFaint}>
                /{count.total}
              </Text>
            </Text>
            <View style={styles.charge}>
              <ChargeBar done={count.done} total={count.total} />
              <Text variant="small" tone="muted" style={{ fontSize: 12 }}>
                {t('done')} ›
              </Text>
            </View>
          </Press>
          </TourSpot>
        )}
      </View>

    </>
  );

  const rest = (
    <>
      {!display.showHabits ? null : habits.length === 0 ? (
        <Empty icon="flame-outline" title={t('Start one small habit')} body={t('Something you can do in two minutes, every day.')} action={t('Add a habit')} onAction={() => router.push('/habit')} />
      ) : (
        <Section
          title={t('Habits')}
          right={
            <Press onPress={() => router.push('/habits')} hitSlop={10}>
              <Text variant="small" tone="muted">
                {t('All')}
              </Text>
            </Press>
          }>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.md, paddingHorizontal: 2, paddingBottom: 2 }}>
            {habits.map((h) => {
              const streak = habitStreak(h, n.today, weekStartsOn);
              return (
                <View key={h.id} style={{ alignItems: 'center', gap: 2, width: 76 }}>
                  <HabitRing habit={h} size={48} onPress={() => tickHabit(h, n.today, tone, weekStartsOn)} />
                  <Text variant="small" tone="muted" numberOfLines={2} style={{ marginTop: 2, fontSize: 12, lineHeight: 15, textAlign: 'center' }}>
                    {h.name}
                  </Text>
                  {(h.perDay ?? 1) > 1 ? (
                    <Text variant="small" tone="muted" style={{ fontSize: 12, fontWeight: '600' }}>
                      {countFor(h, n.today)}/{h.perDay}
                    </Text>
                  ) : streak > 0 ? (
                    // Two texts: a see-through grey would dim the flame too.
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                      <Text style={{ fontSize: 11 }}>🔥</Text>
                      <Text variant="small" tone="muted" style={{ fontSize: 12, fontWeight: '600' }}>
                        {streak}
                      </Text>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        </Section>
      )}

      {display.showStats && (
      <View style={{ flexDirection: 'row', gap: space.md - 2 }}>
        <StatCard value={n.streak} unit={t('day streak')} note={t('Best {bestStreak}', { bestStreak: n.bestStreak })} href="/streaks" />
        <StatCard value={focusToday} unit={t('min')} note={t('Focused today')} href="/focus" />
      </View>
      )}

      {!display.showGoals ? null : activeGoals.length > 0 ? (
        <Section
          title={t('Goals')}
          right={
            <Press onPress={() => router.push('/goals')} hitSlop={10}>
              <Text variant="small" tone="muted">
                {t('All')}
              </Text>
            </Press>
          }>
          <View style={{ gap: space.sm }}>
            {activeGoals.slice(0, 2).map((g) => (
              <GoalCard key={g.id} goal={g} compact />
            ))}
          </View>
        </Section>
      ) : (
        <Offer icon="flag-outline" label={t('Set a goal to work towards')} onPress={() => router.push('/goal')} />
      )}

      <CountdownStack items={upcoming} />
    </>
  );

  // Open foldable: the day (or week) as an hour-by-hour calendar, with the month and the rest of Today beside it.
  if (wide) {
    const nudge = isToday && (!timerIdle ? <FocusNowCard compact /> : nudges[0] ? <NudgeStrip nudge={nudges[0]} more={nudges.length - 1} onMore={() => showDialog({ title: t('Also waiting'), actions: nudges.slice(1).map((x) => ({ label: x.title, onPress: () => x.onPress?.() })) })} /> : null);
    const carry = carryOver.length > 0 && (
      <Offer icon="arrow-forward-circle-outline" label={tn(carryOver.length, 'Move {n} unfinished plan to tomorrow', 'Move {n} unfinished plans to tomorrow')} onPress={moveUnfinished} />
    );
    return (
      <>
        {header}
        <DisplaySheet visible={sheet} onClose={() => setSheet(false)} />
        {span === 'week' ? (
          <>
            {nudge}
            <WeekView days={weekDays} tasks={tasks} onOpenDay={pickFromStrip} />
            <QuickAdd date={day < weekStart || day > addDays(weekStart, 6) ? weekStart : day} placeholder={t('Add to this week… e.g. Gym friday 7am')} />
            <View style={styles.cols}>
              <View style={styles.col}>{rest}</View>
            </View>
          </>
        ) : (
          <View style={styles.cols}>
            <View style={[styles.col, { flex: 1.2 }]}>
              {nudge}
              <WeekView days={[day]} tasks={tasks} onOpenDay={pickFromStrip} hideHead />
              {carry}
              <QuickAdd date={day} placeholder={isToday ? t('Add to today… e.g. Gym at {time}', { time: use24h ? '07:00' : '7am' }) : t('Add to {day}… e.g. Call mum {time}', { day: formatDay(day), time: use24h ? '18:00' : '6pm' })} />
            </View>
            <View style={styles.col}>
              <MonthGrid month={day} selected={day} onSelect={pickFromStrip} tasks={tasks} weekStartsOn={weekStartsOn} />
              {isToday && <FromEarlier items={n.overdue.filter((o) => o.day < n.today)} />}
              {rest}
            </View>
          </View>
        )}
      </>
    );
  }

  return (
    <>
      {header}
      <DisplaySheet visible={sheet} onClose={() => setSheet(false)} />
      {showMonth ? (
        <MonthGrid month={day} selected={day} onSelect={pickFromStrip} tasks={tasks} weekStartsOn={weekStartsOn} />
      ) : span === 'week' ? null : (
        // The tour lights up the week and its fold arrow together (just the arrow when it's folded).
        <TourSpot id="today.week">
          <FoldableWeek open={display.showWeek} onToggle={() => setDisplay({ showWeek: !display.showWeek })}>
            <WeekStrip selected={day} onSelect={pickFromStrip} onSwipe={swipeWeek} tasks={tasks} weekStartsOn={weekStartsOn} />
          </FoldableWeek>
        </TourSpot>
      )}

      {isToday && (!timerIdle ? <FocusNowCard compact /> : nudges[0] ? <NudgeStrip nudge={nudges[0]} more={nudges.length - 1} onMore={() => showDialog({ title: t('Also waiting'), actions: nudges.slice(1).map((x) => ({ label: x.title, onPress: () => x.onPress?.() })) })} /> : null)}

      {span === 'week' && !showMonth ? (
        <>
          <WeekView days={weekDays} tasks={tasks} onOpenDay={pickFromStrip} />
          <QuickAdd date={day < weekStart || day > addDays(weekStart, 6) ? weekStart : day} placeholder={t('Add to this week… e.g. Gym friday 7am')} />
        </>
      ) : (
        <>
        {isToday && <FromEarlier items={n.overdue.filter((o) => o.day < n.today)} />}
        <Section
          title={isToday ? t('Your day') : t('Plan for {day}', { day: formatDay(day) })}
          right={
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
              <TourSpot id="today.add">
                <Press onPress={() => router.push({ pathname: '/task', params: { date: day } })} hitSlop={10} accessibilityLabel={t('Add a plan')}>
                  <Text variant="small" color={c.accentInk} style={{ fontWeight: '600' }}>
                    {t('+ Add')}
                  </Text>
                </Press>
              </TourSpot>
            </View>
          }>
          <DayPlan day={day} items={items} />
          {carryOver.length > 0 && (
            <Offer icon="arrow-forward-circle-outline" label={tn(carryOver.length, 'Move {n} unfinished plan to tomorrow', 'Move {n} unfinished plans to tomorrow')} onPress={moveUnfinished} />
          )}
          <QuickAdd date={day} placeholder={isToday ? t('Add to today… e.g. Gym at {time}', { time: use24h ? '07:00' : '7am' }) : t('Add to {day}… e.g. Call mum {time}', { day: formatDay(day), time: use24h ? '18:00' : '6pm' })} />
          {isToday && n.open.length > 0 && timerIdle && <Offer icon="timer-outline" label={t('Putting something off?')} detail={t('Focus on it for 5 minutes')} onPress={startFive} />}
        </Section>
        </>
      )}

      {rest}
    </>
  );
}

/** One helpful next step, as a quiet pill the full width of the page. */
function Offer({ icon, label, detail, onPress }: { icon: IconName; label: string; detail?: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} style={[styles.offer, { borderColor: c.border, backgroundColor: c.surface }]} accessibilityRole="button">
      <Icon name={icon} size={18} color={c.accentInk} />
      <View style={{ flex: 1 }}>
        <Text variant="small" style={{ fontWeight: '600' }}>
          {label}
        </Text>
        {detail && (
          <Text variant="small" tone="muted" style={{ fontSize: 13 }}>
            {detail}
          </Text>
        )}
      </View>
      <Icon name="chevron-forward" size={16} color={c.outline} />
    </Press>
  );
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  titleBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  todayPill: { height: 34, paddingHorizontal: 12, borderRadius: 17, justifyContent: 'center' },
  offer: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46, paddingVertical: space.sm, paddingHorizontal: space.lg, borderRadius: 23, borderWidth: 1 },
  count: { alignItems: 'flex-end', marginStart: 'auto', paddingStart: space.sm },
  charge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -2 },
  span: { width: 170, flexShrink: 0 },
  cols: { flexDirection: 'row', alignItems: 'flex-start', gap: space.xl },
  col: { flex: 1, minWidth: 0, gap: space.md + 2 },
});
