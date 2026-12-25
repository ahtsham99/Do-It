import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Button, Card, Icon, PopTick, Press, SwipeToDelete, Text } from '@/components/ui';
import { deleteTaskWithUndo } from '@/features/delete/deleteWithUndo';
import { completeTask } from '@/features/nudges/celebrate';
import { missTask, unmissTask } from '@/features/nudges/missed';
import { useNow } from '@/features/nudges/useNow';
import type { Occurrence } from '@/features/tasks/logic';
import { PlanIcon } from '@/features/tasks/PlanIcon';
import { Spotlight } from '@/features/spotlight/Spotlight';
import { useDisplay } from '@/features/today/display';
import { endMin, freeBefore, isOver, isRunning, minutesTo, nestTimed } from '@/features/today/nest';
import { timeWidth } from '@/features/today/timeColumn';
import { addMinutesToTime, formatDuration, formatTime, timeFromDate, toKey, type DayKey } from '@/lib/dates';
import { useSettings } from '@/store/hooks';
import { hexAlpha, radius, space, textOn, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** iOS system orange: "Missed" (owned, not deleted). */
const SYSTEM_ORANGE = { light: '#FF9500', dark: '#FF9F0A' };

/** The time and length of a plan, for the timeline maths. */
const span = (o: Occurrence) => ({ time: o.task.time!, duration: o.task.duration });

interface Clock {
  today: DayKey;
  /** "HH:mm" */
  now: string;
}

/** Where a plan stands: under way (its time is running), late (its time has gone by), or neither. */
function standing({ task, day, done, missed }: Occurrence, { today, now }: Clock): 'running' | 'late' | null {
  if (done || missed || day > today) return null;
  if (day < today) return 'late';
  if (!task.time) return null;
  const x = { time: task.time, duration: task.duration };
  return isRunning(x, now) ? 'running' : isOver(x, now) ? 'late' : null;
}

/**
 * The day as a simple timeline: "Anytime" first, then everything with a time
 * in order. On today, the plan that's under way says how long is left; between
 * plans a "Now" line shows where you are. Tap the circle to tick, tap the row to
 * edit, swipe right to tick, swipe left for Missed or Delete.
 *
 * With "Show completed plans" off, done plans hide behind a tap. That tap only
 * peeks for now (the setting stays as it is) and a second tap hides them again.
 */
export function DayPlan({ day, items: all, compact }: { day: DayKey; items: Occurrence[]; compact?: boolean }) {
  const { c } = useTheme();
  const display = useDisplay();
  // Peeking at done plans while the setting hides them. Resets on another day or a setting change.
  const [peek, setPeek] = useState<DayKey | null>(null);
  const [seenSetting, setSeenSetting] = useState(display.showCompleted);
  if (seenSetting !== display.showCompleted) {
    setSeenSetting(display.showCompleted);
    setPeek(null);
  }
  const peeking = !display.showCompleted && peek === day;
  const showDone = display.showCompleted || peeking;
  const items = showDone ? all : all.filter((o) => !o.done);
  const hiddenDone = all.length - items.length;
  const doneCount = all.filter((o) => o.done).length;
  const togglePeek = () => setPeek(peeking ? null : day);
  const { use24h } = useSettings();
  // Ticks every minute, so the line and "left" move while the page is open.
  const date = useNow();
  const today = toKey(date);
  const now = timeFromDate(date);
  const clock = { today, now };
  const anytime = items.filter((o) => !o.task.time);
  // Plans that happen inside a longer plan (a break during work) sit inside its card.
  const nodes = nestTimed(
    items.filter((o) => o.task.time),
    span,
  );
  const free = freeBefore(nodes, span);
  const timed = nodes.map((n) => n.item);
  const between = day === today && !timed.some((o) => standing(o, clock) === 'running');
  const nowIndex = between ? timed.findIndex((o) => o.task.time! > now) : -1;
  const showNowAtEnd = between && timed.length > 0 && nowIndex === -1;
  const anytimeLabel = anytime.length ? t('Anytime') : '';
  // Follows the phone's text size, up to a point, so larger times fit too.
  const { fontScale } = useWindowDimensions();
  const timeW = Math.round(timeWidth([...anytimeLabel.split(' '), ...timed.map((o) => formatTime(o.task.time!, use24h))]) * Math.min(1.4, Math.max(1, fontScale)));
  // Only what's left of the gap you're in counts as free.
  if (nowIndex >= 0) free[nowIndex] = Math.min(free[nowIndex], minutesTo(endMin({ time: timed[nowIndex].task.time! }), now));

  // Everything's done and completed plans are hidden.
  if (items.length === 0 && hiddenDone > 0) {
    return (
      <Press onPress={togglePeek} accessibilityRole="button" accessibilityLabel={t('Show completed plans')}>
        {compact ? (
          <Text variant="small" tone="faint" style={{ paddingHorizontal: 4 }}>
            {t('All {n} done', { n: hiddenDone })} ✓
          </Text>
        ) : (
          <Card style={{ alignItems: 'center', paddingVertical: space.lg, gap: 4 }}>
            <Icon name="checkmark-done-outline" size={22} color={c.accentInk} />
            <Text style={{ fontWeight: '500' }}>{t('All {n} done', { n: hiddenDone })}</Text>
            <Text variant="small" tone="muted">
              {t('Tap to show completed plans')}
            </Text>
          </Card>
        )}
      </Press>
    );
  }
  if (items.length === 0 && compact) {
    return (
      <Text variant="small" tone="faint" style={{ paddingHorizontal: 4 }}>
        {t('Nothing planned')}
      </Text>
    );
  }
  if (items.length === 0) {
    return (
      <Card style={{ alignItems: 'center', paddingVertical: space.xl, gap: 4 }}>
        <Icon name="calendar-clear-outline" size={22} color={c.textFaint} />
        <Text style={{ fontWeight: '500', marginTop: 4 }}>{day === today ? t('Nothing planned yet') : t('A free day')}</Text>
        <Text variant="small" tone="muted" style={{ textAlign: 'center' }}>
          {day === today ? t('Add the first thing below. Try “Gym at 7am”.') : t('Tap below to plan it, or type “Gym at 7am”.')}
        </Text>
        {/* Today already has the add field right underneath; other days get a clear button. */}
        {day !== today && (
          <Button small label={t('Plan this day')} icon="add" onPress={() => router.push({ pathname: '/task', params: { date: day } })} style={{ marginTop: space.sm }} />
        )}
      </Card>
    );
  }

  return (
    // Straight on the page, not inside another card, so the colour comes first.
    <View style={{ paddingVertical: space.xs }}>
      {anytime.map((o, i) => (
        <Row key={`${o.task.id}:${o.day}`} occ={o} clock={clock} timeW={timeW} label={i === 0 ? anytimeLabel : ''} last={i === anytime.length - 1 && timed.length === 0} />
      ))}
      {nodes.map(({ item: o, children }, i) => (
        <Fragment key={`${o.task.id}:${o.day}`}>
          {i === nowIndex && <NowLine now={now} use24h={use24h} timeW={timeW} />}
          {/* Free time since everything above ended, so time inside a long plan never counts. */}
          {free[i] >= 30 && !compact && display.showFreeTime && <FreeGap minutes={free[i]} timeW={timeW} />}
          <Row occ={o} clock={clock} timeW={timeW} inner={children} label={formatTime(o.task.time!, use24h)} last={i === timed.length - 1 && !showNowAtEnd} />
        </Fragment>
      ))}
      {showNowAtEnd && <NowLine now={now} use24h={use24h} timeW={timeW} />}
      {/* Setting off: a small switch to show or hide the done ones, so a peek can be undone. */}
      {!display.showCompleted && doneCount > 0 && (
        <Press
          onPress={togglePeek}
          accessibilityRole="button"
          accessibilityLabel={peeking ? t('Hide completed plans') : t('Show completed plans')}
          style={styles.peekRow}>
          <View style={{ width: timeW }} />
          <Icon name={peeking ? 'eye-off-outline' : 'checkmark-done-outline'} size={15} color={c.textFaint} />
          <Text variant="small" tone="faint" style={{ fontSize: 13 }}>
            {peeking ? t('Hide completed plans') : `${t('Show completed plans')} (${doneCount})`}
          </Text>
        </Press>
      )}
    </View>
  );
}

/**
 * Row height for a plan. No range: the standard 50. With a range it grows with
 * the length (1h 50, 2h 90, 4h 130, 8h+ ~170, capped at 180), so a long block
 * like a work day looks long without pushing the rest of the day off screen.
 */
export function blockHeight(duration?: number | null) {
  if (!duration || duration <= 60) return 50;
  return Math.round(Math.min(180, 50 + 40 * Math.log2(duration / 60)));
}

function FreeGap({ minutes, timeW }: { minutes: number; timeW: number }) {
  const { c } = useTheme();
  return (
    <View style={styles.freeRow}>
      <View style={{ width: timeW }} />
      <View style={styles.rail}>
        <View style={[styles.freeLine, { borderColor: c.border }]} />
      </View>
      <Text variant="small" tone="faint" style={{ paddingLeft: 6, fontSize: 12 }}>
        {t('Free')} · {formatDuration(minutes)}
      </Text>
    </View>
  );
}

function NowLine({ now, use24h, timeW }: { now: string; use24h: boolean; timeW: number }) {
  const { c } = useTheme();
  return (
    <View style={styles.nowRow} accessibilityLabel={t('Now, {time}', { time: formatTime(now, use24h) })}>
      <Text variant="small" color={c.accentInk} numberOfLines={1} style={[styles.nowLabel, { width: timeW + 12 }]}>
        {t('Now')}
      </Text>
      <View style={[styles.nowDot, { backgroundColor: c.accent }]} />
      <View style={[styles.nowLine, { backgroundColor: c.accent }]} />
    </View>
  );
}

function Row({ occ, clock, timeW, label, last, inner = [] }: { occ: Occurrence; clock: Clock; timeW: number; label: string; last: boolean; inner?: Occurrence[] }) {
  const { c, paint, dark } = useTheme();
  const { task, day, done: ticked, missed } = occ;
  // Missed plans look closed like done ones (no strike-through, a ✕ instead of a tick).
  const done = ticked || missed;
  const miss = dark ? SYSTEM_ORANGE.dark : SYSTEM_ORANGE.light;
  const stands = standing(occ, clock);
  const late = stands === 'late';
  const running = stands === 'running';
  // Only pop the tick when it was ticked here, not for plans that were done already.
  const [tapped, setTapped] = useState(false);
  const complete = () => {
    setTapped(true);
    completeTask(task, day);
  };
  const { use24h } = useSettings();
  const end = task.time && task.duration ? addMinutesToTime(task.time, task.duration) : null;
  // Plans with a time range get a block as tall as their length, so the day's shape is visible at a glance.
  // Nested rows need room under the title, so the card grows when it holds a few.
  const blockH = Math.max(blockHeight(task.duration), inner.length ? 62 + inner.length * 38 : 0);
  const tint = task.color ? paint(task.color) : c.accent;
  // A chosen colour fills the block solidly (like a calendar event); plain timed plans stay soft.
  const solid = !!task.color && !done;
  const ink = solid ? textOn(tint) : undefined;
  return (
    <Spotlight target={{ kind: 'task', id: task.id, day }} inset={-3}>
    <SwipeToDelete
      onDelete={() => deleteTaskWithUndo(task, day)}
      onComplete={complete}
      done={ticked}
      borderRadius={radius.md}
      labelled
      actions={[
        missed
          ? { label: t('Not missed'), icon: 'arrow-undo', color: miss, onPress: () => unmissTask(task, day) }
          : { label: t('Missed'), icon: 'close', color: miss, onPress: () => missTask(task, day) },
      ]}>
      <View style={[styles.row, { minHeight: blockH }]}>
        <View style={{ width: timeW }}>
          {/* A time stays on one line; "Anytime" is a few words in some languages. */}
          <Text variant="small" tone={late ? 'danger' : running ? 'accent' : 'muted'} style={{ fontSize: 13, fontWeight: running ? '600' : '500' }} numberOfLines={task.time ? 1 : 3}>
            {label}
          </Text>
          {end && (
            <Text variant="small" tone="faint" style={{ fontSize: 11 }} numberOfLines={1}>
              –{formatTime(end, use24h)}
            </Text>
          )}
        </View>
        <View style={styles.rail}>
          {!last && <View style={[styles.line, { backgroundColor: c.border }]} />}
          <Press
            haptic={false}
            onPress={complete}
            hitSlop={10}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ticked }}
            accessibilityLabel={missed ? t('Missed: {title}. Tap if you did it after all', { title: task.title }) : t('Complete {title}', { title: task.title })}
            style={[styles.dot, { borderColor: missed ? miss : ticked ? c.accent : late ? c.danger : running ? c.accentInk : c.outline, backgroundColor: missed ? miss : ticked ? c.accent : c.bg }]}>
            {ticked && <PopTick size={14} pop={tapped} color={c.accentText} />}
            {missed && <Icon name="close" size={14} color="#fff" />}
          </Press>
        </View>
        <Press
          haptic={false}
          style={[
            styles.body,
            task.duration || task.color
              ? [styles.block, task.duration ? styles.fill : null, { backgroundColor: done ? c.surfaceAlt : solid ? tint : hexAlpha(tint, dark ? 0.34 : 0.16) }]
              : null,
          ]}
          onPress={() => router.push({ pathname: '/task', params: { id: task.id, day } })}>
          <View style={styles.head}>
            <PlanIcon task={task} size={20} color={ink} faded={done} style={styles.icon} />
            <View style={{ flex: 1 }}>
              <Text numberOfLines={2} tone={done ? 'faint' : 'default'} color={ink} style={[{ fontWeight: solid ? '600' : '500' }, ticked && { textDecorationLine: 'line-through' }]}>
                {task.title}
              </Text>
              {(missed || task.repeat !== 'none' || task.reminder != null || task.duration) && (
                <View style={{ flexDirection: 'row', gap: 6, marginTop: 2, alignItems: 'center' }}>
                  {missed && (
                    <Text variant="small" color={miss} style={{ fontSize: 12, fontWeight: '700' }}>
                      {t('Missed')}
                    </Text>
                  )}
                  {running ? (
                    <Text variant="small" color={ink ?? c.text} style={{ fontSize: 12, fontWeight: '700' }}>
                      {t('Now')} · {t('{length} left', { length: formatDuration(minutesTo(endMin(span(occ)), clock.now)) })}
                    </Text>
                  ) : task.duration ? (
                    <Text variant="small" tone="muted" color={ink} style={{ fontSize: 12, fontWeight: ink ? '500' : '400' }}>
                      {formatDuration(task.duration)}
                    </Text>
                  ) : null}
                  {task.repeat !== 'none' && <Icon name="repeat" size={13} color={ink ?? c.textFaint} />}
                  {task.reminder != null && <Icon name="notifications-outline" size={12} color={ink ?? c.textFaint} />}
                </View>
              )}
            </View>
          </View>
          {inner.length > 0 && (
            <View style={styles.nest}>
              {inner.map((o) => (
                <NestedRow key={`${o.task.id}:${o.day}`} occ={o} clock={clock} parentSolid={solid} parentDone={done} ink={ink} tint={tint} />
              ))}
            </View>
          )}
        </Press>
      </View>
    </SwipeToDelete>
    </Spotlight>
  );
}

/**
 * A plan inside a longer plan's card (a break during work): its time, a tick
 * circle and its title on one slim line. Tap the circle to tick, the row to edit.
 */
function NestedRow({ occ, clock, parentSolid, parentDone, ink, tint }: { occ: Occurrence; clock: Clock; parentSolid: boolean; parentDone: boolean; ink?: string; tint: string }) {
  const { c, dark } = useTheme();
  const { use24h } = useSettings();
  const { task, day, done: ticked, missed } = occ;
  const done = ticked || missed;
  const miss = dark ? SYSTEM_ORANGE.dark : SYSTEM_ORANGE.light;
  const late = standing(occ, clock) === 'late';
  const fg = ink ?? c.text;
  const onSolid = parentSolid && !parentDone;
  const bg = onSolid ? (dark ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.22)') : hexAlpha(c.text, 0.06);
  const ring = missed ? miss : done ? (onSolid ? fg : c.accent) : late ? c.danger : onSolid ? hexAlpha(fg, 0.75) : c.outline;
  return (
    <Press
      haptic={false}
      onPress={() => router.push({ pathname: '/task', params: { id: task.id, day } })}
      accessibilityLabel={task.title}
      style={[styles.nrow, { backgroundColor: bg }]}>
      <Text variant="small" color={late && !onSolid ? c.danger : hexAlpha(fg, 0.9)} style={{ fontSize: 12, fontWeight: '600', minWidth: 40 }} numberOfLines={1}>
        {formatTime(task.time!, use24h)}
      </Text>
      <Press
        haptic={false}
        onPress={() => completeTask(task, day)}
        hitSlop={10}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: ticked }}
        accessibilityLabel={missed ? t('Missed: {title}. Tap if you did it after all', { title: task.title }) : t('Complete {title}', { title: task.title })}
        style={[styles.ndot, { borderColor: ring, backgroundColor: done ? ring : 'transparent' }]}>
        {ticked && <Icon name="checkmark" size={10} color={onSolid ? tint : c.accentText} />}
        {missed && <Icon name="close" size={10} color="#fff" />}
      </Press>
      <PlanIcon task={task} size={13} color={fg} faded={done} />
      <Text
        numberOfLines={1}
        color={done ? hexAlpha(fg, 0.75) : fg}
        style={[{ flex: 1, fontSize: 14, fontWeight: '600' }, ticked && { textDecorationLine: 'line-through' }]}>
        {task.title}
      </Text>
      {task.duration ? (
        <Text variant="small" color={hexAlpha(fg, 0.85)} style={{ fontSize: 12 }}>
          {formatDuration(task.duration)}
        </Text>
      ) : null}
      {task.repeat !== 'none' && <Icon name="repeat" size={12} color={hexAlpha(fg, 0.85)} />}
      {task.reminder != null && <Icon name="notifications-outline" size={11} color={hexAlpha(fg, 0.85)} />}
    </Press>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', minHeight: 50, paddingVertical: 4 },
  rail: { width: 34, alignItems: 'center', alignSelf: 'stretch' },
  line: { position: 'absolute', top: 30, bottom: -8, width: 2, borderRadius: 1 },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  body: { flex: 1, paddingLeft: 6, paddingTop: 2, paddingBottom: 8, paddingRight: 4 },
  // A block with a range fills its row, so there's no empty space under it.
  fill: { alignSelf: 'stretch' },
  block: { borderRadius: radius.md, paddingLeft: 12, paddingTop: 6, marginBottom: 6, marginRight: 2 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  // Taller than one line of text, without pushing the title down.
  icon: { marginVertical: -5 },
  nest: { marginTop: 8, gap: 6 },
  nrow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.sm, paddingVertical: 6, paddingHorizontal: 8 },
  ndot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  freeRow: { flexDirection: 'row', alignItems: 'center', height: 26 },
  freeLine: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 2, borderStyle: 'dashed' },
  peekRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  nowRow: { flexDirection: 'row', alignItems: 'center', height: 18 },
  // Longer words ("Maintenant") may use the space up to the dot.
  nowLabel: { marginRight: -12, fontSize: 11, fontWeight: '700' },
  nowDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 13, marginRight: -2 },
  nowLine: { flex: 1, height: 2, borderRadius: 1 },
});
