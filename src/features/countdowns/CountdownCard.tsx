import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Glyph, Press, SwipeToDelete, Text } from '@/components/ui';
import { deleteCountdownWithUndo } from '@/features/delete/deleteWithUndo';
import { formatDay } from '@/lib/dates';
import type { Countdown } from '@/store/types';
import { SERIF, hexAlpha, radius, space, useTheme, wash } from '@/theme';

import { countdownLabel, daysUntil } from './logic';
import { t, tn } from '@/lib/i18n';

/** Countdown card with a soft wash of its colour. `hero` is the large "Next up" version on Today. */
export function CountdownCard({ item, hero, flat }: { item: Countdown; hero?: boolean; flat?: boolean }) {
  const { c, paint, dark } = useTheme();
  const fill = paint(item.color, 'fill');
  // Calm colour: solid colour is kept for the day's timeline.
  const WHITE = c.text;
  const SOFT = c.textMuted;
  const card = { backgroundColor: wash(c.surface, fill, dark ? 0.22 : 0.1), borderColor: wash(c.border, fill, dark ? 0.4 : 0.25), borderWidth: 1 };
  const tile = { backgroundColor: hexAlpha(fill, dark ? 0.3 : 0.16) };
  const days = daysUntil(item);
  const past = days < 0;
  const { big, small } = countdownLabel(days);
  const open = () => router.push({ pathname: '/countdown', params: { id: item.id } });
  const shadow = { boxShadow: `0px 10px 24px ${c.shadow}` };

  if (hero) {
    return (
      <Press onPress={open} style={[styles.hero, card, !flat && shadow]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text variant="caption" color={SOFT} style={{ textTransform: 'uppercase' }}>
            {t('Next up')}
          </Text>
          <View style={[styles.heroIcon, tile]}>
            <Glyph value={item.icon} size={18} color={fill} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap', marginTop: -space.sm }}>
          <Text color={WHITE} style={{ fontFamily: SERIF, fontSize: 44, lineHeight: 48 }}>
            {big}
          </Text>
          <Text color={WHITE} style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={2}>
            {days === 0 ? t('is {title}', { title: item.title }) : tn(days, 'day to {title}', 'days to {title}', { title: item.title })}
          </Text>
        </View>
        <Text variant="small" color={SOFT}>
          {formatDay(item.date, { relative: false })}
        </Text>
      </Press>
    );
  }

  return (
    <SwipeToDelete onDelete={() => deleteCountdownWithUndo(item)}>
    <Press onPress={open} style={[styles.row, card, { opacity: past ? 0.7 : 1 }, shadow]}>
      <View style={[styles.tile, tile]}>
        <Glyph value={item.icon} size={26} color={fill} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text color={WHITE} style={{ fontSize: 19 }} numberOfLines={2}>
          {item.title}
        </Text>
        <Text variant="caption" color={SOFT} style={{ textTransform: 'uppercase' }}>
          {formatDay(item.date, { relative: false })}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text color={WHITE} style={{ fontFamily: SERIF, fontSize: days === 0 ? 30 : 40, lineHeight: 44 }}>
          {big}
        </Text>
        {small ? (
          <Text color={SOFT} style={{ fontSize: 10, letterSpacing: 2, textTransform: 'uppercase' }}>
            {small}
          </Text>
        ) : null}
      </View>
    </Press>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, paddingHorizontal: space.xl - 4, paddingVertical: space.lg, gap: space.sm, minHeight: 128, justifyContent: 'space-between' },
  heroIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    padding: space.lg + 2,
    paddingRight: space.xl,
    borderRadius: radius.xl,
  },
  tile: {
    width: 58,
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
