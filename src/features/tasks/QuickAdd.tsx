import { router } from 'expo-router';
import { useContext, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { HighlightInput } from '@/components/HighlightInput';
import { Icon, Press, Text, showToast } from '@/components/ui';
import { ScreenScroll } from '@/components/ui/Screen';
import { addMinutesToTime, formatDay, formatTime, type DayKey } from '@/lib/dates';
import { to24hText } from '@/lib/to24hText';
import { addTask } from '@/store/actions/tasks';
import { useSettings } from '@/store/hooks';
import { font, radius, space, useTheme } from '@/theme';

import { parseQuickAdd } from './parseQuickAdd';
import { t } from '@/lib/i18n';

/**
 * One-line planning: type "Gym tomorrow at 7am" and it lands on the right
 * day and time, with a reminder at that time. A preview shows what it understood.
 */
export function QuickAdd({ date, placeholder = t('Add to your day… e.g. Gym at 7am') }: { date: DayKey; placeholder?: string }) {
  const { c, fonts } = useTheme();
  const { use24h } = useSettings();
  const [text, setText] = useState('');
  // Adding a plan pushes the field down, and the preview hangs under it: keep both clear of the keyboard.
  const page = useContext(ScreenScroll);
  const box = useRef<ComponentRef<typeof View>>(null);
  const typing = useRef(false);
  const parsed = parseQuickAdd(text);
  const day = parsed.date ?? date;
  const understood = text.trim().length > 0 && (parsed.date || parsed.time);

  const submit = () => {
    if (!parsed.title.trim() || !text.trim()) return;
    addTask({ title: parsed.title, date: day, repeat: 'none', time: parsed.time ?? null, duration: parsed.duration ?? null, reminder: parsed.time ? 0 : null });
    if (day !== date) {
      const to = { day: formatDay(day), time: parsed.time ? formatTime(parsed.time, use24h) : '' };
      showToast(parsed.time ? t('Added to {day} at {time}', to) : t('Added to {day}', to), 'calendar-outline');
    }
    setText('');
  };

  return (
    <View ref={box} onLayout={() => typing.current && page?.aboveKeyboard(box.current)} style={{ gap: 6 }}>
      <View style={[styles.wrap, { backgroundColor: c.surface, borderColor: c.border }]}>
        {/* + opens the full plan form for this day (whatever you've typed comes along). */}
        <Press
          onPress={() => {
            router.push({ pathname: '/task', params: { date: day, ...(parsed.title && text.trim() ? { title: parsed.title } : {}), ...(parsed.time ? { time: parsed.time } : {}), ...(parsed.duration ? { duration: String(parsed.duration) } : {}) } });
            setText('');
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('Add with details')}
          style={[styles.plus, { backgroundColor: c.accentSoft }]}>
          <Icon name="add" size={20} color={c.accentInk} />
        </Press>
        <HighlightInput
          value={text}
          spans={parsed.spans}
          highlight={{ color: c.accentInk, backgroundColor: c.accentSoft }}
          accessibilityLabel={t('Add a plan')}
          onChangeText={(t) => setText(use24h ? to24hText(t) : t)}
          placeholder={placeholder}
          placeholderTextColor={c.textFaint}
          onFocus={() => (typing.current = true)}
          onBlur={() => (typing.current = false)}
          onSubmitEditing={submit}
          returnKeyType="done"
          submitBehavior="submit"
          style={[font.body, styles.input, { color: c.text, fontFamily: fonts.text(400) }]}
        />
        {text.trim().length > 0 && (
          <Press keepKeyboard onPress={submit} style={[styles.go, { backgroundColor: c.accent }]} accessibilityLabel={t('Add')}>
            <Icon name="arrow-up" size={18} color={c.accentText} />
          </Press>
        )}
      </View>
      {understood ? (
        <View style={styles.preview}>
          <Chip icon="calendar-outline" label={formatDay(day)} />
          {parsed.time && (
            <Chip
              icon="time-outline"
              label={parsed.duration ? `${formatTime(parsed.time, use24h)}–${formatTime(addMinutesToTime(parsed.time, parsed.duration), use24h)}` : formatTime(parsed.time, use24h)}
            />
          )}
          {parsed.time && <Chip icon="notifications-outline" label={t('Reminder at that time')} />}
        </View>
      ) : null}
    </View>
  );
}

function Chip({ icon, label }: { icon: React.ComponentProps<typeof Icon>['name']; label: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: c.accentSoft }]}>
      <Icon name={icon} size={13} color={c.accentInk} />
      <Text variant="small" color={c.accentInk} style={{ fontSize: 12, fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingStart: space.md,
    paddingEnd: 6,
    height: 52,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  input: { flex: 1, height: '100%', fontSize: 16, outlineStyle: 'none' } as object,
  plus: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginStart: -4 },
  go: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  preview: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingHorizontal: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 26, borderRadius: radius.pill },
});
