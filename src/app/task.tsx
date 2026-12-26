import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { useGoneItem } from '@/hooks/useGoneItem';
import { useLinkParams } from '@/hooks/useLinkParams';
import { ColorPicker, DateTimeField, PremiumColorDots } from '@/components/pickers';
import { Button, Card, Chip, Field, Icon, Label, Press, SheetHeader, Text, TextInput, Toggle, showDialog, SheetScreen, resolveFont } from '@/components/ui';
import { IconTile } from '@/features/icons/IconTile';
import { REMINDER_OPTIONS, isMissed, repeatFromDays, repeatSummary, repeatWeekdays } from '@/features/tasks/logic';
import { addDays, formatDay, formatDuration, formatTime, isDayKey, isTimeKey, minutesBetween, todayKey, weekdayLetters, weekdayLong, type DayKey } from '@/lib/dates';
import { formatTimeRange } from '@/lib/timeRange';
import { addTask, deleteTask, skipOccurrence, updateTask } from '@/store/actions/tasks';
import { missTask, unmissTask } from '@/features/nudges/missed';
import { useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';
import { SWATCHES, radius, space, textOn, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** Quick lengths in minutes; Custom covers anything else (e.g. 7 min). Tap a picked chip again for no end. */
const LENGTHS = [30, 60, 90, 120];

export default function TaskEditor() {
  const { c, fonts, paint } = useTheme();
  const params = useLinkParams<'id' | 'date' | 'day' | 'title' | 'time' | 'duration' | 'quick'>();
  const existing = useStore((s) => s.tasks.find((t) => t.id === params.id && !t.deletedAt));
  useGoneItem(params.id, !!existing, '/');
  // A link can say anything: only a real date, time and length are used.
  const askedTime = isTimeKey(params.time) ? params.time : null;
  const askedMinutes = Math.round(Number(params.duration));
  const { use24h, notificationsEnabled, weekStartsOn } = useSettings();

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [date, setDate] = useState<DayKey>(existing?.date ?? (isDayKey(params.date) ? params.date : todayKey()));
  const [time, setTime] = useState<string | null>(existing?.time ?? askedTime);
  // The plan's length is stored as minutes: a quick chip, or Custom for any length (typed minutes or an end time).
  const startDuration = existing?.duration ?? (askedMinutes < 24 * 60 ? askedMinutes : null);
  const [length, setLength] = useState<number | null>(startDuration && startDuration > 0 ? startDuration : null);
  const [custom, setCustom] = useState(length != null && !LENGTHS.includes(length));
  const [hoursText, setHoursText] = useState(length && length >= 60 ? String(Math.floor(length / 60)) : '');
  const [minutesText, setMinutesText] = useState(length ? String(length % 60) : '');
  const [reminder, setReminder] = useState<number | null>(existing?.reminder ?? (askedTime ? 0 : null));
  // Repeat: the weekdays it comes back on (0 = Sunday), or every month on the same date.
  const [days, setDays] = useState<number[]>(() => (existing ? repeatWeekdays(existing) ?? [] : []));
  const [monthly, setMonthly] = useState(existing?.repeat === 'monthly');
  const [color, setColor] = useState<string | null>(existing?.color ?? null);
  const [icon, setIcon] = useState(existing?.icon ?? '');
  // The day it was opened from (a repeating plan has many), or its own.
  const day = isDayKey(params.day) ? params.day : (existing?.date ?? date);

  // No overnight plans: a length that runs past 23:59 is cut to end at 23:59.
  const duration = time && length && length > 0 ? Math.min(length, minutesBetween(time, '23:59')) : null;
  const lengthInvalid = time != null && custom && (length == null || length <= 0 || duration == null || duration <= 0);
  const canSave = title.trim().length > 0 && !lengthInvalid;

  const pickLength = (m: number) => {
    setCustom(false);
    const next = length === m && !custom ? null : m;
    setLength(next);
    setHoursText(next && next >= 60 ? String(Math.floor(next / 60)) : '');
    setMinutesText(next ? String(next % 60) : '');
  };
  const typeLength = (h: string, m: string) => {
    const hh = h.replace(/[^0-9]/g, '').slice(0, 2);
    const mm = m.replace(/[^0-9]/g, '').slice(0, 3);
    setHoursText(hh);
    setMinutesText(mm);
    const total = Number(hh || 0) * 60 + Number(mm || 0);
    setLength(total > 0 ? total : null);
  };
  const toggleDay = (d: number) => {
    setMonthly(false);
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]));
  };
  const presetDays = (next: number[], month = false) => (setDays(next), setMonthly(month));
  const chooseRepeat = () =>
    showDialog({
      title: t('Repeat'),
      actions: [
        { label: t('Never'), onPress: () => presetDays([]) },
        { label: t('Every day'), onPress: () => presetDays([0, 1, 2, 3, 4, 5, 6]) },
        { label: t('Weekdays'), onPress: () => presetDays([1, 2, 3, 4, 5]) },
        { label: t('Weekends'), onPress: () => presetDays([0, 6]) },
        { label: t('Every month'), onPress: () => presetDays([], true) },
      ],
    });
  const repeatText = monthly ? t('Every month') : repeatSummary({ ...repeatFromDays(days), date }, weekStartsOn);
  // Week order follows the "week starts on" setting; letters come from the app language.
  const letters = weekdayLetters(weekStartsOn);
  const order = weekStartsOn === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  const repeating = monthly || days.length > 0;

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const save = () => {
    if (!canSave) return;
    const repeat = monthly ? { repeat: 'monthly' as const, repeatDays: undefined } : { repeatDays: undefined, ...repeatFromDays(days) };
    const data = { title: title.trim(), notes: notes.trim() || undefined, date, time, duration: duration && duration > 0 ? duration : null, reminder, ...repeat, color, icon: icon || null };
    if (existing) updateTask(existing.id, data);
    else addTask(data);
    close();
  };

  const remove = () => {
    if (!existing) return;
    if (existing.repeat !== 'none') {
      showDialog({ title: t('Delete repeating task'), actions: [
        { label: t('Delete only {day}', { day: formatDay(day) }), onPress: () => (skipOccurrence(existing, day), close()) },
        { label: t('Delete all occurrences'), destructive: true, onPress: () => (deleteTask(existing.id), close()) },
      ] });
    } else {
      showDialog({
        title: t('Delete task?'),
        message: t('“{title}” will be removed.', { title: existing.title }),
        actions: [{ label: t('Delete'), destructive: true, onPress: () => (deleteTask(existing.id), close()) }],
      });
    }
  };

  const today = todayKey();
  const quickDates: { label: string; value: DayKey }[] = [
    { label: t('Today'), value: today },
    { label: t('Tomorrow'), value: addDays(today, 1) },
    { label: t('Next week'), value: addDays(today, 7) },
  ];

  return (
    <SheetScreen>
      <View>
        <SheetHeader title={existing ? t('Edit plan') : t('Add to plan')} onSave={save} canSave={canSave} />
      </View>
      <ScrollView keyboardDismissMode="on-drag" automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          {/* Looks the way the plan will on Today: its icon on its colour. */}
          <IconTile
            kind="plan"
            value={icon}
            color={color ? paint(color) : c.accent}
            onPick={setIcon}
            ink={color ? textOn(paint(color)) : icon ? c.text : c.outline}
            style={{ borderRadius: radius.lg, borderWidth: 1, borderColor: color ? paint(color) : c.border, backgroundColor: color ? paint(color) : c.surface }}
          />
          <View style={{ flex: 1 }}>
            <Field
              placeholder={t('What’s the plan?')}
              value={title}
              onChangeText={setTitle}
              // From the Lock Screen "Add a plan" widget: ready to type straight away.
              autoFocus={!existing && params.quick === '1'}
              returnKeyType="done"
              onSubmitEditing={save}
              style={{ fontSize: 20, fontWeight: '600', minHeight: 58 }}
            />
          </View>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('When')}</Label>
          <Card style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {quickDates.map((q) => (
                <Chip key={q.label} label={q.label} selected={date === q.value} onPress={() => setDate(q.value)} />
              ))}
            </View>
            <Row label={t('Date')}>
              <DateTimeField mode="date" value={date} onChange={setDate} />
            </Row>
            <Row label={t('Time')}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {time && <DateTimeField mode="time" value={time} onChange={setTime} use24h={use24h} />}
                <Toggle
                  value={time != null}
                  onValueChange={(v) => {
                    setTime(v ? '09:00' : null);
                    // Forgetful by default: a timed reminder pings you at that time.
                    if (v && reminder == null && !existing) setReminder(0);
                  }}
                />
              </View>
            </Row>
            {time && (
              <View style={{ gap: space.sm }}>
                <Text variant="small" tone="muted">{t('How long?')}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
                  {LENGTHS.map((m) => (
                    <Chip key={m} label={formatDuration(m)} selected={!custom && length === m} onPress={() => pickLength(m)} />
                  ))}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Chip label={t('Custom')} icon="create-outline" selected={custom} onPress={() => setCustom(!custom)} />
                  {custom && (
                    <>
                    <TextInput
                      value={hoursText}
                      onChangeText={(h) => typeLength(h, minutesText)}
                      keyboardType="number-pad"
                      returnKeyType="done"
                      maxLength={2}
                      placeholder="0"
                      placeholderTextColor={c.textFaint}
                      selectTextOnFocus
                      accessibilityLabel={t('Hours')}
                      style={resolveFont({ width: 56, height: 40, paddingHorizontal: space.sm, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, color: c.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }, fonts)}
                    />
                    <Text tone="muted">{t('h')}</Text>
                    <TextInput
                      value={minutesText}
                      onChangeText={(m) => typeLength(hoursText, m)}
                      keyboardType="number-pad"
                      returnKeyType="done"
                      maxLength={3}
                      autoFocus={!length}
                      placeholder="0"
                      placeholderTextColor={c.textFaint}
                      selectTextOnFocus
                      accessibilityLabel={t('Minutes')}
                      style={resolveFont({ width: 56, height: 40, paddingHorizontal: space.sm, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, color: c.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }, fonts)}
                    />
                    <Text tone="muted">{t('min')}</Text>
                    </>
                  )}
                </View>
                {(duration != null || lengthInvalid) && (
                  <Text variant="small" tone={lengthInvalid ? 'danger' : 'muted'}>
                    {lengthInvalid
                      ? t('Type how long it takes.')
                      : `${formatTimeRange(time, duration, use24h)} · ${formatDuration(duration!)}`}
                  </Text>
                )}
              </View>
            )}
          </Card>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('Remind me')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {REMINDER_OPTIONS.map((o) => (
              <Chip
                key={String(o.value)}
                label={o.label}
                icon={o.value == null ? undefined : 'notifications-outline'}
                selected={reminder === o.value}
                onPress={() => setReminder(o.value)}
              />
            ))}
          </View>
          {reminder != null && (
            <Text variant="small" tone="muted">
              {!time ? t('No time set — you’ll be reminded at {time}. ', { time: formatTime('09:00', use24h) }) : ''}
              {Platform.OS === 'web'
                ? t('In the web app, this shows on your main page when it’s time.')
                : !notificationsEnabled
                  ? t('Turn on notifications in Settings to get this reminder.')
                  : ''}
            </Text>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <Card style={{ gap: space.md }}>
            <Press
              onPress={chooseRepeat}
              accessibilityRole="button"
              accessibilityLabel={`${t('Repeat')}: ${repeatText}`}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
              <Text>{t('Repeat')}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1, marginStart: space.md }}>
                <Text tone={repeating ? undefined : 'muted'} numberOfLines={1} style={{ flexShrink: 1, fontWeight: repeating ? '600' : '400' }}>
                  {repeatText}
                </Text>
                <Icon name="chevron-forward" size={16} color={c.outline} />
              </View>
            </Press>
            <View style={{ height: 1, backgroundColor: c.border }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {order.map((d, i) => {
                const on = !monthly && days.includes(d);
                return (
                  <Press
                    key={d}
                    onPress={() => toggleDay(d)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={weekdayLong(addDays('2024-01-07', d))}
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: on ? c.accent : c.surfaceAlt,
                    }}>
                    <Text style={{ fontWeight: '700', fontSize: 16 }} color={on ? c.accentText : c.text}>
                      {letters[i]}
                    </Text>
                  </Press>
                );
              })}
            </View>
            {repeating && (
              <Text variant="small" tone="muted">
                {monthly
                  ? t('On day {n} of each month, from {day}.', { n: Number(date.slice(8)), day: formatDay(date, { relative: false }) })
                  : t('Starts {day}. Tick it off each day on its own.', { day: formatDay(date, { relative: false }) })}
              </Text>
            )}
          </Card>
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('Colour')}</Label>
          <ColorPicker colors={SWATCHES} value={color ?? ''} onChange={setColor}>
            <PremiumColorDots value={color} onChange={setColor} />
            <Press
              onPress={() => setColor(null)}
              accessibilityLabel={t('No colour')}
              accessibilityState={{ selected: !color }}
              style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, padding: 3, borderColor: !color ? c.text : 'transparent' }}>
              <View style={{ flex: 1, borderRadius: 20, borderWidth: 1.5, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="ban-outline" size={18} color={c.textFaint} />
              </View>
            </Press>
          </ColorPicker>
        </View>

        <Field label={t('Notes')} placeholder={t('Details, links, sub-steps…')} value={notes} onChangeText={setNotes} multiline />

        <Button label={existing ? t('Save changes') : t('Add to plan')} onPress={save} disabled={!canSave} />
        {existing && (
          <Button
            kind="secondary"
            icon="timer-outline"
            label={t('Focus on this for 5 minutes')}
            onPress={() => {
              close();
              router.push({ pathname: '/focus', params: { taskId: existing.id } });
            }}
          />
        )}
        {existing && (
          // Own it instead of deleting it: stays on its day, counted in "missed this week".
          <Button
            kind="secondary"
            icon={isMissed(existing, day) ? 'arrow-undo' : 'close-circle-outline'}
            label={isMissed(existing, day) ? t('Not missed') : t('I missed this')}
            onPress={() => {
              if (isMissed(existing, day)) unmissTask(existing, day);
              else missTask(existing, day);
              close();
            }}
          />
        )}
        {existing && <Button kind="danger" icon="trash-outline" label={t('Delete')} onPress={remove} />}
      </ScrollView>
    </SheetScreen>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 }}>
      <Text>{label}</Text>
      {children}
    </View>
  );
}
