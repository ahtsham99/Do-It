import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Platform, StyleSheet } from 'react-native';

import { Press, Text } from '@/components/ui';
import { combine, formatDay, formatTime, fromKey, timeFromDate, toKey } from '@/lib/dates';
import { clockLocale, dateLocale, layoutRTL } from '@/lib/i18n';
import { radius, useTheme } from '@/theme';

import type { DateTimeFieldProps } from './types';

/** Native date/time field: iOS compact picker, Android dialog. */
export function DateTimeField({ mode, value, onChange, use24h }: DateTimeFieldProps) {
  const { c, dark } = useTheme();
  const date = mode === 'date' ? fromKey(value) : combine(toKey(new Date()), value);
  const emit = (d: Date) => onChange(mode === 'date' ? toKey(d) : timeFromDate(d));

  if (Platform.OS === 'ios') {
    return (
      <DateTimePicker
        value={date}
        mode={mode}
        display="compact"
        locale={mode === 'time' ? clockLocale(use24h) : dateLocale()}
        themeVariant={dark ? 'dark' : 'light'}
        accentColor={c.accent}
        onValueChange={(_, d) => emit(d)}
        style={layoutRTL() ? styles.spareEnd : styles.spareStart}
      />
    );
  }

  return (
    <Press
      style={[styles.pill, { backgroundColor: c.surfaceAlt }]}
      onPress={() =>
        DateTimePickerAndroid.open({
          value: date,
          mode,
          is24Hour: use24h,
          onValueChange: (_, d) => emit(d),
        })
      }>
      <Text variant="bodyStrong">{mode === 'date' ? formatDay(value) : formatTime(value, use24h)}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  // iPhone's button gets a box 10 wider than itself, on its left in every language. Taken back, so
  // the button lines up with what's above and below it, at the start of a row or (in Arabic) its end.
  spareStart: { marginStart: -10 },
  spareEnd: { marginEnd: -10 },
  pill: { paddingHorizontal: 14, height: 38, justifyContent: 'center', borderRadius: radius.sm },
});
