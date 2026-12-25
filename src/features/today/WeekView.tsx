import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, Press, Text } from '@/components/ui';
import { useNow } from '@/features/nudges/useNow';
import { isOpen, occurrencesOn, type Occurrence } from '@/features/tasks/logic';
import { PlanIcon } from '@/features/tasks/PlanIcon';
import { fromKey, formatTime, timeFromDate, toKey, weekdayShort, type DayKey } from '@/lib/dates';
import { scrollX, t } from '@/lib/i18n';
import { useSettings } from '@/store/hooks';
import type { Task } from '@/store/types';
import { SERIF, hexAlpha, textOn, useTheme } from '@/theme';

import { useDisplay } from './display';

const HOUR_H = 56; // height of one hour
const GUTTER = 44; // hour labels on the left
const HEAD_H = 58; // weekday + date
const CHIP_H = 22; // an "Anytime" plan
const MIN_COL = 88; // narrowest a day column gets before the grid scrolls sideways

const minutes = (time: string) => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};
const pad = (n: number) => String(n).padStart(2, '0');

type Placed = { occ: Occurrence; top: number; height: number; lane: number; lanes: number };

/** Lay out one day's timed plans; plans that overlap share the column side by side. */
function place(items: Occurrence[], startHour: number): Placed[] {
  const sorted = [...items].sort((a, b) => minutes(a.task.time!) - minutes(b.task.time!));
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];
  const close = () => {
    for (const p of cluster) p.lanes = laneEnds.length;
    cluster = [];
    laneEnds = [];
  };
  for (const occ of sorted) {
    const s = minutes(occ.task.time!);
    const e = s + Math.max(occ.task.duration ?? 30, 20);
    if (s >= clusterEnd) close();
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) lane = laneEnds.push(e) - 1;
    else laneEnds[lane] = e;
    clusterEnd = Math.max(clusterEnd, e);
    const p: Placed = { occ, top: ((s - startHour * 60) / 60) * HOUR_H, height: Math.max(((e - s) / 60) * HOUR_H, 24), lane, lanes: 1 };
    cluster.push(p);
    out.push(p);
  }
  close();
  return out;
}

/**
 * The week as a calendar grid: hours down the side, a column per day, plans
 * placed by time and length. Plans without a time sit in the "Anytime" row.
 * When seven columns don't fit, the days slide sideways and open on today.
 * Tap a day's header to open it, a plan to edit it, or an empty slot to add one there.
 */
export function WeekView({ days, tasks, onOpenDay, hideHead }: { days: DayKey[]; tasks: Task[]; onOpenDay: (d: DayKey) => void; /** One day under its own big title: no weekday header. */ hideHead?: boolean }) {
  const { c } = useTheme();
  const { use24h } = useSettings();
  const { showCompleted } = useDisplay();
  // Ticks every minute, so the line moves, and the highlighted day changes at midnight.
  const date = useNow();
  const today = toKey(date);
  const now = timeFromDate(date);
  const [width, setWidth] = useState(0);

  const cols = useMemo(
    () =>
      days.map((d) => {
        const all = occurrencesOn(tasks, d).filter((o) => showCompleted || isOpen(o));
        return { d, timed: all.filter((o) => o.task.time), anytime: all.filter((o) => !o.task.time) };
      }),
    [days, tasks, showCompleted],
  );

  // Hours shown: at least 7am–10pm, stretched to fit early or late plans.
  const [startHour, endHour] = useMemo(() => {
    let s = 7;
    let e = 22;
    for (const col of cols)
      for (const o of col.timed) {
        const m = minutes(o.task.time!);
        s = Math.min(s, Math.floor(m / 60));
        e = Math.max(e, Math.ceil((m + (o.task.duration ?? 30)) / 60));
      }
    return [s, Math.min(24, e)];
  }, [cols]);
  const hours = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);

  const maxAnytime = Math.max(0, ...cols.map((x) => x.anytime.length));
  const anytimeRows = Math.min(3, maxAnytime);
  const anytimeH = anytimeRows ? anytimeRows * (CHIP_H + 3) + 8 : 0;

  const avail = Math.max(0, width - GUTTER);
  const n = days.length;
  const fits = avail / n >= MIN_COL;
  const colW = fits ? avail / n : Math.max(MIN_COL, avail / 3.5);
  const headH = hideHead ? 0 : HEAD_H;

  // Open on today (or the start of the week).
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const todayIdx = days.indexOf(today);
  // By its first day, not `days`: that's a new list every minute, and the week would slide back by itself.
  const first = days[0];
  useEffect(() => {
    if (!width || fits) return;
    const x = todayIdx > 0 ? Math.max(0, Math.min(todayIdx, 7) * colW - colW * 0.25) : 0;
    requestAnimationFrame(() => scroller.current?.scrollTo({ x: scrollX(x, n * colW - avail), animated: false }));
  }, [width, fits, colW, todayIdx, first, n, avail]);

  const addAt = (d: DayKey, hour: number) => router.push({ pathname: '/task', params: { date: d, time: `${pad(hour)}:00` } });

  const nowY = ((minutes(now) - startHour * 60) / 60) * HOUR_H;
  const gridH = hours.length * HOUR_H;

  return (
    <Card padded={false} style={{ overflow: 'hidden' }}>
      <View style={{ flexDirection: 'row' }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {/* Hour labels stay put while the days slide. */}
        <View style={{ width: GUTTER }}>
          {headH > 0 && <View style={{ height: headH, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }} />}
          {anytimeH > 0 && (
            <View style={[styles.anytimeLabel, { height: anytimeH, borderBottomColor: c.border }]}>
              <Text variant="small" tone="faint" style={{ fontSize: 10, textAlign: 'center' }} numberOfLines={2}>
                {t('Anytime')}
              </Text>
            </View>
          )}
          <View style={{ height: gridH }}>
            {hours.map((h, i) =>
              i === 0 ? null : (
                <Text key={h} variant="small" tone="faint" style={[styles.hour, { top: i * HOUR_H - 7 }]} numberOfLines={1}>
                  {formatTime(`${pad(h)}:00`, use24h)}
                </Text>
              ),
            )}
          </View>
        </View>

        {width > 0 && (
          <ScrollView ref={scroller} horizontal scrollEnabled={!fits} showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
            <View>
              {/* Weekday and date */}
              {headH > 0 && <View style={{ flexDirection: 'row', height: HEAD_H, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }}>
                {cols.map(({ d }) => {
                  const isToday = d === today;
                  return (
                    <Press key={d} onPress={() => onOpenDay(d)} accessibilityRole="button" accessibilityLabel={t('Plan for {day}', { day: weekdayShort(d) })} style={[styles.head, { width: colW }, d < today && { opacity: 0.5 }]}>
                      <Text variant="caption" color={isToday ? c.accentInk : c.textMuted} style={{ fontWeight: '600' }} numberOfLines={1}>
                        {weekdayShort(d)}
                      </Text>
                      <View style={[styles.num, isToday && { backgroundColor: c.accent }]}>
                        <Text color={isToday ? c.accentText : c.text} style={{ fontFamily: SERIF, fontSize: 19, lineHeight: 23 }}>
                          {fromKey(d).getDate()}
                        </Text>
                      </View>
                    </Press>
                  );
                })}
              </View>}

              {/* Anytime: plans without a time */}
              {anytimeH > 0 && (
                <View style={{ flexDirection: 'row', height: anytimeH, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }}>
                  {cols.map(({ d, anytime }) => {
                    const shown = anytime.length > anytimeRows ? anytime.slice(0, anytimeRows - 1) : anytime;
                    const more = anytime.length - shown.length;
                    return (
                      <View key={d} style={[styles.anytimeCol, { width: colW, borderStartColor: c.border }, d < today && { opacity: 0.55 }]}>
                        {shown.map((o) => (
                          <Chip key={o.task.id} occ={o} />
                        ))}
                        {more > 0 && (
                          <Press onPress={() => onOpenDay(d)} style={[styles.chip, { backgroundColor: c.surfaceAlt }]}>
                            <Text variant="small" tone="muted" style={{ fontSize: 11 }}>
                              {t('{n} more', { n: more })}
                            </Text>
                          </Press>
                        )}
                      </View>
                    );
                  })}
                </View>
              )}

              {/* The hours */}
              <View style={{ flexDirection: 'row', height: gridH }}>
                {hours.map((h, i) => (i === 0 ? null : <View key={h} pointerEvents="none" style={[styles.hourLine, { top: i * HOUR_H, backgroundColor: c.border }]} />))}
                {cols.map(({ d, timed }) => {
                  const past = d < today;
                  return (
                    <View key={d} style={[styles.col, { width: colW, borderStartColor: c.border }, d === today && { backgroundColor: hexAlpha(c.accent, 0.04) }]}>
                      {/* Each empty hour is a tap target that adds a plan at that time. */}
                      {!past &&
                        hours.map((h, i) => (
                          <Press key={h} haptic={false} onPress={() => addAt(d, h)} accessibilityLabel={t('Add to {day}', { day: `${weekdayShort(d)} ${formatTime(`${pad(h)}:00`, use24h)}` })} style={[styles.slot, { top: i * HOUR_H }]} />
                        ))}
                      {place(timed, startHour).map((p) => (
                        <Event key={`${p.occ.task.id}:${d}`} placed={p} colW={colW} faded={past} />
                      ))}
                      {d === today && nowY >= 0 && nowY <= gridH && (
                        <View pointerEvents="none" style={[styles.now, { top: nowY - 1 }]}>
                          <View style={[styles.nowDot, { backgroundColor: c.danger }]} />
                          <View style={[styles.nowLine, { backgroundColor: c.danger }]} />
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </Card>
  );
}

/** A plan on the grid: a solid block in its colour, sized by how long it takes. */
function Event({ placed, colW, faded }: { placed: Placed; colW: number; faded: boolean }) {
  const { c, paint, dark } = useTheme();
  const { use24h } = useSettings();
  const { occ, top, height, lane, lanes } = placed;
  const { task, day } = occ;
  // Missed plans fade like done ones, without the strike-through.
  const done = occ.done || occ.missed;
  const w = (colW - 4) / lanes;
  const tint = task.color ? paint(task.color) : c.accent;
  const solid = !!task.color && !done;
  const ink = done ? c.textFaint : solid ? textOn(tint) : c.text;
  // As many title lines as the block can hold; the time only when there's room to spare.
  const showTime = height >= 52;
  const titleLines = Math.max(1, Math.floor((height - 6) / 14) - (showTime ? 1 : 0));
  // The icon leads the block when there's room beside the words. In a narrow column it sits next to the time, so the title keeps its full width.
  const roomy = w >= 140;
  const leads = roomy || (!showTime && w >= 72);
  return (
    <Press
      haptic={false}
      onPress={() => router.push({ pathname: '/task', params: { id: task.id, day } })}
      accessibilityLabel={`${task.title}, ${formatTime(task.time, use24h)}`}
      style={[
        styles.event,
        {
          top: top + 1,
          height: height - 2,
          start: 2 + lane * w,
          width: w - 2,
          backgroundColor: done ? c.surfaceAlt : solid ? tint : hexAlpha(tint, dark ? 0.36 : 0.18),
        },
        faded && !done && { opacity: 0.6 },
      ]}>
      <View style={styles.titled}>
        {leads && <PlanIcon task={task} size={roomy && showTime ? 18 : 11} color={ink} faded={done} />}
        <View style={{ flex: 1 }}>
          <Text color={ink} numberOfLines={titleLines} style={[{ fontSize: 11.5, lineHeight: 14, fontWeight: '600' }, occ.done && { textDecorationLine: 'line-through' }]}>
            {task.title}
          </Text>
          {showTime && (
            <View style={[styles.titled, { justifyContent: 'space-between' }]}>
              <Text color={ink} numberOfLines={1} style={{ flexShrink: 1, fontSize: 11, lineHeight: 13 }}>
                {formatTime(task.time, use24h)}
              </Text>
              {!leads && <PlanIcon task={task} size={13} color={ink} faded={done} style={{ marginVertical: -3 }} />}
            </View>
          )}
        </View>
      </View>
    </Press>
  );
}

/** A plan without a time, in the Anytime row. */
function Chip({ occ }: { occ: Occurrence }) {
  const { c, paint } = useTheme();
  const { task, day } = occ;
  // Missed plans fade like done ones, without the strike-through.
  const done = occ.done || occ.missed;
  const tint = task.color ? paint(task.color) : null;
  const solid = !!tint && !done;
  return (
    <Press
      haptic={false}
      onPress={() => router.push({ pathname: '/task', params: { id: task.id, day } })}
      accessibilityLabel={task.title}
      style={[styles.chip, styles.titled, { backgroundColor: solid ? tint! : c.surfaceAlt }]}>
      <PlanIcon task={task} size={11} color={solid ? textOn(tint!) : c.text} faded={done} />
      <Text numberOfLines={1} color={done ? c.textFaint : solid ? textOn(tint!) : c.text} style={[{ flexShrink: 1, fontSize: 11, fontWeight: '500' }, occ.done && { textDecorationLine: 'line-through' }]}>
        {task.title}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', justifyContent: 'center', gap: 2 },
  num: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  anytimeLabel: { justifyContent: 'center', paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth },
  anytimeCol: { paddingHorizontal: 2, paddingVertical: 4, gap: 3, borderStartWidth: StyleSheet.hairlineWidth },
  chip: { height: CHIP_H, borderRadius: 6, paddingHorizontal: 5, justifyContent: 'center' },
  hour: { position: 'absolute', end: 6, fontSize: 11 },
  hourLine: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  col: { borderStartWidth: StyleSheet.hairlineWidth },
  slot: { position: 'absolute', left: 0, right: 0, height: HOUR_H },
  titled: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 5 },
  event: { position: 'absolute', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2, overflow: 'hidden' },
  now: { position: 'absolute', start: -4, end: 0, flexDirection: 'row', alignItems: 'center' },
  nowDot: { width: 8, height: 8, borderRadius: 4 },
  nowLine: { flex: 1, height: 2 },
});
