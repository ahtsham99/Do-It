import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Icon, Press, SwipeToDelete, Text } from '@/components/ui';
import { deleteTaskWithUndo } from '@/features/delete/deleteWithUndo';
import { completeTask } from '@/features/nudges/celebrate';
import type { Occurrence } from '@/features/tasks/logic';
import { Spotlight } from '@/features/spotlight/Spotlight';
import { useDisplay } from '@/features/today/display';
import { addMinutesToTime, formatDuration, formatTime, minutesBetween, nowTime, todayKey, type DayKey } from '@/lib/dates';
import { useSettings } from '@/store/hooks';
import { hexAlpha, radius, space, textOn, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

const TIME_W = 54;

/**
 * The day as a simple timeline: "Anytime" first, then everything with a time
 * in order, with a "Now" line on today. Tap the circle to tick, tap the row to
 * edit, swipe right to tick, swipe left to delete.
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
  const today = todayKey();
  const now = nowTime();
  const anytime = items.filter((o) => !o.task.time);
  const timed = items.filter((o) => o.task.time).sort((a, b) => (a.task.time! < b.task.time! ? -1 : 1));
  const nowIndex = day === today ? timed.findIndex((o) => o.task.time! > now) : -1;
  const showNowAtEnd = day === today && timed.length > 0 && nowIndex === -1;

  // Everything's done and completed plans are hidden.
  if (items.length === 0 && hiddenDone > 0) {
    return (
      <Press onPress={togglePeek} accessibilityRole="button" accessibilityLabel={t('Show completed plans')}>
        {compact ? (
          <Text variant="small" tone="faint" style={{ paddingHorizontal: 4 }}>
            All {hiddenDone} done ✓
          </Text>
        ) : (
          <Card style={{ alignItems: 'center', paddingVertical: space.lg, gap: 4 }}>
            <Icon name="checkmark-done-outline" size={22} color={c.accent} />
            <Text style={{ fontWeight: '500' }}>All {hiddenDone} done</Text>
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
        <Row key={`${o.task.id}:${o.day}`} occ={o} label={i === 0 ? t('Anytime') : ''} last={i === anytime.length - 1 && timed.length === 0} />
      ))}
      {timed.map((o, i) => {
        // Free time between the end of the previous plan and this one.
        const prev = timed[i - 1];
        const prevEnd = prev ? addMinutesToTime(prev.task.time!, prev.task.duration ?? 0) : null;
        const free = prevEnd ? minutesBetween(prevEnd, o.task.time!) : 0;
        return (
          <Fragment key={`${o.task.id}:${o.day}`}>
            {free >= 30 && !compact && display.showFreeTime && <FreeGap minutes={free} />}
            {i === nowIndex && <NowLine now={now} use24h={use24h} />}
            <Row occ={o} label={formatTime(o.task.time!, use24h)} last={i === timed.length - 1 && !showNowAtEnd} />
          </Fragment>
        );
      })}
      {showNowAtEnd && <NowLine now={now} use24h={use24h} />}
      {/* Setting off: a small switch to show or hide the done ones, so a peek can be undone. */}
      {!display.showCompleted && doneCount > 0 && (
        <Press
          onPress={togglePeek}
          accessibilityRole="button"
          accessibilityLabel={peeking ? t('Hide completed plans') : t('Show completed plans')}
          style={styles.peekRow}>
          <View style={{ width: TIME_W }} />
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

function FreeGap({ minutes }: { minutes: number }) {
  const { c } = useTheme();
  return (
    <View style={styles.freeRow}>
      <View style={{ width: TIME_W }} />
      <View style={styles.rail}>
        <View style={[styles.freeLine, { borderColor: c.border }]} />
      </View>
      <Text variant="small" tone="faint" style={{ paddingLeft: 6, fontSize: 12 }}>
        Free · {formatDuration(minutes)}
      </Text>
    </View>
  );
}

function NowLine({ now, use24h }: { now: string; use24h: boolean }) {
  const { c } = useTheme();
  return (
    <View style={styles.nowRow} accessibilityLabel={t('Now, {time}', { time: formatTime(now, use24h) })}>
      <Text variant="small" color={c.accent} style={{ width: TIME_W, fontSize: 11, fontWeight: '700' }}>
        {t('NOW')}
      </Text>
      <View style={[styles.nowDot, { backgroundColor: c.accent }]} />
      <View style={[styles.nowLine, { backgroundColor: c.accent }]} />
    </View>
  );
}

function Row({ occ, label, last }: { occ: Occurrence; label: string; last: boolean }) {
  const { c, paint } = useTheme();
  const { task, day, done } = occ;
  const late = !done && (day < todayKey() || (day === todayKey() && !!task.time && task.time < nowTime()));
  const { use24h } = useSettings();
  const end = task.time && task.duration ? addMinutesToTime(task.time, task.duration) : null;
  // Plans with a time range get a block as tall as their length, so the day's shape is visible at a glance.
  const blockH = blockHeight(task.duration);
  const tint = task.color ? paint(task.color) : c.accent;
  // A chosen colour fills the block solidly (like a calendar event); plain timed plans stay soft.
  const solid = !!task.color && !done;
  const ink = solid ? textOn(tint) : undefined;
  return (
    <Spotlight target={{ kind: 'task', id: task.id, day }} inset={-3}>
    <SwipeToDelete onDelete={() => deleteTaskWithUndo(task, day)} onComplete={() => completeTask(task, day)} done={done} borderRadius={radius.md}>
      <View style={[styles.row, { minHeight: blockH }]}>
        <View style={{ width: TIME_W }}>
          <Text variant="small" tone={late ? 'danger' : 'muted'} style={{ fontSize: 13, fontWeight: '500' }} numberOfLines={1}>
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
            onPress={() => completeTask(task, day)}
            hitSlop={10}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            accessibilityLabel={t('Complete {title}', { title: task.title })}
            style={[styles.dot, { borderColor: done ? c.accent : late ? c.danger : c.border, backgroundColor: done ? c.accent : c.bg }]}>
            {done && <Icon name="checkmark" size={14} color={c.accentText} />}
          </Press>
        </View>
        <Press
          haptic={false}
          style={[
            styles.body,
            task.duration || task.color
              ? [styles.block, task.duration ? styles.fill : null, { backgroundColor: done ? c.surfaceAlt : solid ? tint : hexAlpha(tint, 0.16), borderLeftColor: done ? c.border : solid ? 'rgba(0,0,0,0.22)' : tint }]
              : null,
          ]}
          onPress={() => router.push({ pathname: '/task', params: { id: task.id, day } })}>
          <Text numberOfLines={2} tone={done ? 'faint' : 'default'} color={ink} style={[{ fontWeight: solid ? '600' : '500' }, done && { textDecorationLine: 'line-through' }]}>
            {task.title}
          </Text>
          {(task.repeat !== 'none' || task.reminder != null || task.duration) && (
            <View style={{ flexDirection: 'row', gap: 6, marginTop: 2, alignItems: 'center' }}>
              {task.duration ? (
                <Text variant="small" tone="muted" color={ink && hexAlpha(ink, 0.8)} style={{ fontSize: 12 }}>
                  {formatDuration(task.duration)}
                </Text>
              ) : null}
              {task.repeat !== 'none' && <Icon name="repeat" size={13} color={ink ? hexAlpha(ink, 0.75) : c.textFaint} />}
              {task.reminder != null && <Icon name="notifications-outline" size={12} color={ink ? hexAlpha(ink, 0.75) : c.textFaint} />}
            </View>
          )}
        </Press>
      </View>
    </SwipeToDelete>
    </Spotlight>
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
  block: { borderRadius: radius.md, borderLeftWidth: 3, paddingLeft: 10, paddingTop: 6, marginBottom: 6, marginRight: 2 },
  freeRow: { flexDirection: 'row', alignItems: 'center', height: 26 },
  freeLine: { position: 'absolute', top: 0, bottom: 0, borderLeftWidth: 2, borderStyle: 'dashed' },
  peekRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8 },
  nowRow: { flexDirection: 'row', alignItems: 'center', height: 18 },
  nowDot: { width: 8, height: 8, borderRadius: 4, marginLeft: 13, marginRight: -2 },
  nowLine: { flex: 1, height: 2, borderRadius: 1 },
});
