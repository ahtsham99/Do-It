import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { Press, Text } from '@/components/ui';
import { fromKey, range, startOfWeek, todayKey, weekdayShort, type DayKey } from '@/lib/dates';
import type { Task } from '@/store/types';
import { radius, useTheme } from '@/theme';
import { isRTL } from '@/lib/i18n';

import { occurrencesOn } from './logic';

export function WeekStrip({
  selected,
  onSelect,
  onSwipe,
  tasks,
  weekStartsOn,
}: {
  selected: DayKey;
  onSelect: (d: DayKey) => void;
  /** Swipe sideways for the next (1) or previous (-1) week. */
  onSwipe?: (dir: 1 | -1) => void;
  tasks: Task[];
  weekStartsOn: 0 | 1;
}) {
  const { c } = useTheme();
  const today = todayKey();
  // Pass a stable onSwipe (e.g. from useCallback) so this is built once.
  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a clearly sideways drag; taps still pick a day.
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < 40) return;
          const forward = g.dx < 0 !== isRTL();
          onSwipe?.(forward ? 1 : -1);
        },
      }),
    [onSwipe],
  );
  return (
    <View
      style={styles.row}
      {...(onSwipe ? pan.panHandlers : null)}>
      {range(startOfWeek(selected, weekStartsOn), 7).map((d) => {
        const sel = d === selected;
        const open = occurrencesOn(tasks, d).some((o) => !o.done);
        return (
          <Press
            key={d}
            haptic={false}
            onPress={() => onSelect(d)}
            style={[styles.day, { backgroundColor: sel ? c.accent : c.surface, borderColor: c.border }]}>
            <Text variant="caption" color={sel ? c.accentText : c.textMuted}>
              {weekdayShort(d).toUpperCase()}
            </Text>
            <Text variant="heading" color={sel ? c.accentText : d === today ? c.accent : c.text}>
              {fromKey(d).getDate()}
            </Text>
            <View style={[styles.dot, { backgroundColor: open ? (sel ? c.accentText : c.flame) : 'transparent' }]} />
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  day: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
