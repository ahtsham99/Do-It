import { useMemo } from 'react';
import { PanResponder, StyleSheet, View } from 'react-native';

import { Press, Text } from '@/components/ui';
import { fromKey, range, startOfWeek, todayKey, weekdayLetters, weekdayShort, type DayKey } from '@/lib/dates';
import type { Task } from '@/store/types';
import { useTheme } from '@/theme';
import { layoutRTL } from '@/lib/i18n';

import { isOpen, occurrencesOn } from './logic';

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
  const letters = weekdayLetters(weekStartsOn);
  // Pass a stable onSwipe (e.g. from useCallback) so this is built once.
  const pan = useMemo(
    () =>
      PanResponder.create({
        // Only a clearly sideways drag; taps still pick a day.
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < 40) return;
          const forward = g.dx < 0 !== layoutRTL();
          onSwipe?.(forward ? 1 : -1);
        },
      }),
    [onSwipe],
  );
  return (
    <View
      style={styles.row}
      {...(onSwipe ? pan.panHandlers : null)}>
      {range(startOfWeek(selected, weekStartsOn), 7).map((d, i) => {
        const sel = d === selected;
        const open = occurrencesOn(tasks, d).some(isOpen);
        // Plain numbers; only the chosen day gets a filled circle.
        return (
          <Press key={d} haptic={false} onPress={() => onSelect(d)} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={`${weekdayShort(d)} ${fromKey(d).getDate()}`} style={styles.day}>
            <Text variant="caption" color={sel ? c.accent : c.textMuted} style={{ fontWeight: sel ? '700' : '500', letterSpacing: 0 }}>
              {letters[i]}
            </Text>
            <View style={[styles.num, sel && { backgroundColor: c.accent }]}>
              <Text style={{ fontSize: 18, fontWeight: sel || d === today ? '600' : '400' }} color={sel ? c.accentText : d === today ? c.accent : c.text}>
                {fromKey(d).getDate()}
              </Text>
            </View>
            <View style={[styles.dot, { backgroundColor: open ? c.flame : 'transparent' }]} />
          </Press>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 4 },
  num: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
