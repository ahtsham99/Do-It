import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Glyph, Press, SwipeToDelete, Text } from '@/components/ui';
import { deleteCountdownWithUndo } from '@/features/delete/deleteWithUndo';
import type { Countdown } from '@/store/types';
import { SERIF, radius, space, textOn, useTheme } from '@/theme';

import { useStore } from '@/store/store';

import { countdownLabel, daysUntil, whenLabel } from './logic';
import { t, tn } from '@/lib/i18n';

/**
 * Countdown card filled with its own colour (the colour picked for it, which
 * never follows the app colour). `hero` is the larger "Next up" card on Today.
 */
export function CountdownCard({ item, hero, flat }: { item: Countdown; hero?: boolean; flat?: boolean }) {
  const { c, paint } = useTheme();
  const fill = paint(item.color, 'fill');
  const solid = /^#[0-9a-f]{6}$/i.test(fill) ? fill : c.accent;
  const WHITE = textOn(solid);
  const SOFT = WHITE === '#FFFFFF' ? 'rgba(255,255,255,0.78)' : 'rgba(30,28,25,0.66)';
  const card = { backgroundColor: solid };
  const tile = { backgroundColor: WHITE === '#FFFFFF' ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.45)' };
  const use24h = useStore((s) => s.settings.use24h);
  const days = daysUntil(item);
  const when = whenLabel(item, use24h);
  const past = days < 0;
  const { big, small } = countdownLabel(days);
  const open = () => router.push({ pathname: '/countdown', params: { id: item.id } });
  const shadow = { boxShadow: `0px 4px 12px ${c.shadow}` };

  if (hero) {
    return (
      <Press onPress={open} style={[styles.hero, card, !flat && shadow]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text variant="caption" color={SOFT} style={{ textTransform: 'uppercase' }}>
            {t('Next up')}
          </Text>
          <View style={[styles.heroIcon, tile]}>
            <Glyph value={item.icon} size={16} color={WHITE} />
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.sm, flexWrap: 'wrap', marginTop: -space.sm }}>
          <Text color={WHITE} style={{ fontFamily: SERIF, fontSize: 38, lineHeight: 42 }}>
            {big}
          </Text>
          <Text color={WHITE} style={{ fontSize: 16, flexShrink: 1 }} numberOfLines={2}>
            {days === 0 ? t('is {title}', { title: item.title }) : tn(days, 'day to {title}', 'days to {title}', { title: item.title })}
          </Text>
        </View>
        <Text variant="small" color={SOFT} numberOfLines={1}>
          {item.subtitle ? `${item.subtitle} · ${when}` : when}
        </Text>
      </Press>
    );
  }

  return (
    <SwipeToDelete onDelete={() => deleteCountdownWithUndo(item)}>
    <Press onPress={open} style={[styles.row, card, { opacity: past ? 0.75 : 1 }, shadow]}>
      <View style={[styles.tile, tile]}>
        <Glyph value={item.icon} size={20} color={WHITE} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text color={WHITE} style={{ fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {item.title}
        </Text>
        {item.subtitle ? (
          <Text color={SOFT} style={{ fontSize: 13 }} numberOfLines={1}>
            {item.subtitle}
          </Text>
        ) : null}
        <Text variant="caption" color={SOFT} style={{ textTransform: 'uppercase', fontSize: 11, letterSpacing: 1.2 }} numberOfLines={1}>
          {when}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text color={WHITE} style={{ fontFamily: SERIF, fontSize: days === 0 ? 20 : 28, lineHeight: 30 }}>
          {big}
        </Text>
        {small ? (
          <Text color={SOFT} style={{ fontSize: 9, letterSpacing: 1.5, textTransform: 'uppercase' }}>
            {small}
          </Text>
        ) : null}
      </View>
    </Press>
    </SwipeToDelete>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, paddingHorizontal: space.lg, paddingVertical: space.md, gap: space.xs, minHeight: 104, justifyContent: 'space-between' },
  heroIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: space.sm,
    paddingLeft: space.sm,
    paddingRight: space.lg,
    borderRadius: radius.lg,
  },
  tile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
