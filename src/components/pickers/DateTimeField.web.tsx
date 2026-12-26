import { useState } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { formatDay, formatTime, isDayKey, isTimeKey } from '@/lib/dates';
import { radius, useTheme } from '@/theme';

import type { DateTimeFieldProps } from './types';
import { t } from '@/lib/i18n';

/**
 * Web: a styled pill with an invisible native <input> on top, so tapping it on
 * iPhone opens Safari's own date/time wheel.
 */
export function DateTimeField({ mode, value, onChange, use24h }: DateTimeFieldProps) {
  const { c } = useTheme();
  // On a computer a year arrives as it's typed: 0002, 0020, 0202, then 2026. The box keeps
  // what's typed until you leave it, and only a real day or time is passed on.
  const [typed, setTyped] = useState<string | null>(null);
  const isReal = mode === 'date' ? isDayKey : isTimeKey;
  return (
    <View
      style={{
        position: 'relative',
        backgroundColor: c.surfaceAlt,
        borderRadius: radius.sm,
        height: 38,
        paddingHorizontal: 14,
        justifyContent: 'center',
      }}>
      <Text variant="bodyStrong">{mode === 'date' ? formatDay(value) : formatTime(value, use24h)}</Text>
      <input
        type={mode}
        value={typed ?? value}
        // Four-digit years only.
        max={mode === 'date' ? '9999-12-31' : undefined}
        aria-label={mode === 'date' ? t('Date') : t('Time')}
        onChange={(e) => {
          setTyped(e.target.value);
          if (isReal(e.target.value)) onChange(e.target.value);
        }}
        onBlur={() => setTyped(null)}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          opacity: 0,
          border: 0,
          fontSize: 16,
          cursor: 'pointer',
        }}
      />
    </View>
  );
}
