import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, View } from 'react-native';

import { ColorPicker, DateTimeField, PremiumColorDots } from '@/components/pickers';
import { Button, Card, Chip, Field, Icon, Label, Press, SheetHeader, Text, Toggle, showDialog, SheetScreen } from '@/components/ui';
import { REMINDER_OPTIONS, REPEAT_LABELS } from '@/features/tasks/logic';
import { addDays, addMinutesToTime, formatDay, formatDuration, formatTime, minutesBetween, todayKey, type DayKey } from '@/lib/dates';
import { formatTimeRange } from '@/lib/timeRange';
import { addTask, deleteTask, skipOccurrence, updateTask } from '@/store/actions/tasks';
import { useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';
import type { Repeat } from '@/store/types';
import { SWATCHES, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

const REPEATS = Object.keys(REPEAT_LABELS) as Repeat[];

export default function TaskEditor() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string; date?: string; day?: string; title?: string; time?: string; duration?: string }>();
  const existing = useStore((s) => s.tasks.find((t) => t.id === params.id));
  const { use24h, notificationsEnabled } = useSettings();

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [date, setDate] = useState<DayKey>(existing?.date ?? params.date ?? todayKey());
  const [time, setTime] = useState<string | null>(existing?.time ?? params.time ?? null);
  // The plan's length is stored as minutes; here it's picked as a free end time (e.g. 09:00 to 10:55).
  const startDuration = existing?.duration ?? (params.duration ? Number(params.duration) : null);
  const [end, setEnd] = useState<string | null>(time && startDuration ? addMinutesToTime(time, startDuration) : null);
  const [reminder, setReminder] = useState<number | null>(existing?.reminder ?? (params.time ? 0 : null));
  const [repeat, setRepeat] = useState<Repeat>(existing?.repeat ?? 'none');
  const [color, setColor] = useState<string | null>(existing?.color ?? null);

  const duration = time && end ? minutesBetween(time, end) : null;
  const endInvalid = duration != null && duration <= 0;
  const canSave = title.trim().length > 0 && !endInvalid;

  // Moving the start keeps the plan's length, like a calendar.
  const changeStart = (next: string) => {
    if (time && end && duration && duration > 0) setEnd(addMinutesToTime(next, duration));
    setTime(next);
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const save = () => {
    if (!canSave) return;
    const data = { title: title.trim(), notes: notes.trim() || undefined, date, time, duration: duration && duration > 0 ? duration : null, reminder, repeat, color };
    if (existing) updateTask(existing.id, data);
    else addTask(data);
    close();
  };

  const remove = () => {
    if (!existing) return;
    const day = params.day ?? existing.date;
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
      <ScrollView keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.xl, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <Field
          placeholder={t('What’s the plan?')}
          value={title}
          onChangeText={setTitle}
          returnKeyType="done"
          onSubmitEditing={save}
          style={{ fontSize: 20, fontWeight: '600', minHeight: 58 }}
        />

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
            <Row label={time && end ? t('Starts') : t('Time')}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {time && <DateTimeField mode="time" value={time} onChange={changeStart} use24h={use24h} />}
                <Toggle
                  value={time != null}
                  onValueChange={(v) => {
                    setTime(v ? '09:00' : null);
                    if (!v) setEnd(null);
                    // Forgetful by default: a timed reminder pings you at that time.
                    if (v && reminder == null && !existing) setReminder(0);
                  }}
                />
              </View>
            </Row>
            {time && (
              <Row label={t('Ends')}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  {end && <DateTimeField mode="time" value={end} onChange={setEnd} use24h={use24h} />}
                  <Toggle value={end != null} onValueChange={(v) => setEnd(v ? addMinutesToTime(time, 60) : null)} />
                </View>
              </Row>
            )}
            {time && end && (
              <Text variant="small" tone={endInvalid ? 'danger' : 'muted'} style={{ marginTop: -space.sm }}>
                {endInvalid
                  ? t('Pick an end time after {time}.', { time: formatTime(time, use24h) })
                  : `${formatTimeRange(time, duration, use24h)} · ${formatDuration(duration!)}`}
              </Text>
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
              {!time ? t('No time set — you’ll be reminded at 9am. ') : ''}
              {Platform.OS === 'web'
                ? t('In the web app, this shows on your main page when it’s time.')
                : !notificationsEnabled
                  ? t('Turn on notifications in Settings to get this reminder.')
                  : ''}
            </Text>
          )}
        </View>

        <View style={{ gap: space.sm }}>
          <Label>{t('Repeat')}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {REPEATS.map((r) => (
              <Chip key={r} label={REPEAT_LABELS[r]} selected={repeat === r} onPress={() => setRepeat(r)} />
            ))}
          </View>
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
