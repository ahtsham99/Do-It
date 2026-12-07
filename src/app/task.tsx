import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, TextInput, View } from 'react-native';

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
/** Quick lengths in minutes; Custom covers anything else (e.g. 7). */
const LENGTHS = [15, 30, 45, 60, 90, 120];

export default function TaskEditor() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ id?: string; date?: string; day?: string; title?: string; time?: string; duration?: string }>();
  const existing = useStore((s) => s.tasks.find((t) => t.id === params.id));
  const { use24h, notificationsEnabled } = useSettings();

  const [title, setTitle] = useState(existing?.title ?? params.title ?? '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [date, setDate] = useState<DayKey>(existing?.date ?? params.date ?? todayKey());
  const [time, setTime] = useState<string | null>(existing?.time ?? params.time ?? null);
  // The plan's length is stored as minutes: a quick chip, or Custom for any length (typed minutes or an end time).
  const startDuration = existing?.duration ?? (params.duration ? Number(params.duration) : null);
  const [length, setLength] = useState<number | null>(startDuration && startDuration > 0 ? startDuration : null);
  const [custom, setCustom] = useState(length != null && !LENGTHS.includes(length));
  const [minutesText, setMinutesText] = useState(length ? String(length) : '');
  const [reminder, setReminder] = useState<number | null>(existing?.reminder ?? (params.time ? 0 : null));
  const [repeat, setRepeat] = useState<Repeat>(existing?.repeat ?? 'none');
  const [color, setColor] = useState<string | null>(existing?.color ?? null);

  // No overnight plans: a length that runs past 23:59 is cut to end at 23:59.
  const duration = time && length && length > 0 ? Math.min(length, minutesBetween(time, '23:59')) : null;
  const end = time && duration ? addMinutesToTime(time, duration) : null;
  const lengthInvalid = time != null && custom && (length == null || length <= 0 || duration == null || duration <= 0);
  const canSave = title.trim().length > 0 && !lengthInvalid;

  const pickLength = (m: number | null) => {
    setCustom(false);
    setLength(m);
    setMinutesText(m ? String(m) : '');
  };
  const typeMinutes = (text: string) => {
    const digits = text.replace(/[^0-9]/g, '').slice(0, 4);
    setMinutesText(digits);
    setLength(digits ? Number(digits) : null);
  };
  const pickEnd = (next: string) => {
    if (!time) return;
    const m = minutesBetween(time, next);
    setLength(m);
    setMinutesText(m > 0 ? String(m) : '');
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
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm }}>
                  <Chip label={t('No end')} selected={!custom && length == null} onPress={() => pickLength(null)} />
                  {LENGTHS.map((m) => (
                    <Chip key={m} label={formatDuration(m)} selected={!custom && length === m} onPress={() => pickLength(m)} />
                  ))}
                  <Chip label={t('Custom')} icon="create-outline" selected={custom} onPress={() => setCustom(true)} />
                </ScrollView>
                {custom && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <TextInput
                        value={minutesText}
                        onChangeText={typeMinutes}
                        keyboardType="number-pad"
                        returnKeyType="done"
                        maxLength={4}
                        autoFocus={!minutesText}
                        placeholder="7"
                        placeholderTextColor={c.textFaint}
                        selectTextOnFocus
                        accessibilityLabel={t('Minutes')}
                        style={{ width: 72, height: 40, paddingHorizontal: space.md, borderRadius: 12, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, color: c.text, fontSize: 17, fontWeight: '600', textAlign: 'center' }}
                      />
                      <Text tone="muted">{t('min')}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                      <Text tone="muted">{t('Ends')}</Text>
                      <DateTimeField mode="time" value={end ?? addMinutesToTime(time, 1)} onChange={pickEnd} use24h={use24h} />
                    </View>
                  </View>
                )}
                {(duration != null || lengthInvalid) && (
                  <Text variant="small" tone={lengthInvalid ? 'danger' : 'muted'}>
                    {lengthInvalid
                      ? t('Type how many minutes, or pick an end time after {time}.', { time: formatTime(time, use24h) })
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
