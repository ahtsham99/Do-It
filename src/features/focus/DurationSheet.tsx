import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, StyleSheet } from 'react-native';

import { BottomSheet, Button, Text } from '@/components/ui';
import { formatDuration } from '@/lib/dates';
import { dateLocale, t } from '@/lib/i18n';
import { space, useTheme } from '@/theme';

/** True where we can show the iPhone's own hours-and-minutes timer wheel. */
export const nativeDurationWheel = Platform.OS === 'ios';

/** The countdown wheel reads hours and minutes from a date's time of day. */
function asDate(minutes: number, seconds = 0) {
  const d = new Date();
  d.setHours(Math.min(23, Math.floor(minutes / 60)), minutes % 60, seconds, 0);
  return d;
}

/** iPhone: the system countdown wheel (like the Clock app's Timer) in a bottom sheet. */
export function DurationSheet({ visible, minutes, onClose, onSet }: { visible: boolean; minutes: number; onClose: () => void; onSet: (m: number) => void }) {
  const { c, dark } = useTheme();
  const [picked, setPicked] = useState<Date | null>(null);
  const value = picked ?? asDate(minutes);
  const total = value.getHours() * 60 + value.getMinutes();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      // The wheel is given its date before it's made a countdown, and that puts it back on 1 min.
      // So it gets the date again once it's there: a second later, which is new but the same length.
      onShow={() => setPicked(asDate(minutes, 1))}
      onClosed={() => setPicked(null)}
      background={c.surface}
      foot={space.lg}
      style={styles.sheet}>
      <Text variant="heading" style={{ textAlign: 'center' }}>
        {t('Focus length')}
      </Text>
      <DateTimePicker value={value} mode="countdown" display="spinner" locale={dateLocale()} themeVariant={dark ? 'dark' : 'light'} onValueChange={(_, d) => setPicked(d)} />
      <Button
        label={total ? t('Set {length}', { length: formatDuration(total) }) : t('Pick a length')}
        disabled={!total}
        onPress={() => {
          onSet(total);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { padding: space.xl, gap: space.md },
});
