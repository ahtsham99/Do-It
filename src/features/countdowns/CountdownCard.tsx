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
 * never follows the app colour). `hero` is the larger "Next up" card on Today;
 * `stacked` is the same card in a stack, where only the first one is next.
 * `category` names the category on the card, for lists without headings.
 */
export function CountdownCard({ item, hero, stacked, next = true, category }: { item: Countdown; hero?: boolean; stacked?: boolean; next?: boolean; category?: boolean }) {
  const { c, paint } = useTheme();
  const fill = paint(item.color, 'fill');
  const solid = /^#[0-9a-f]{6}$/i.test(fill) ? fill : c.accent;
  const WHITE = textOn(solid);
  // Quieter than the title by size, not by fading: this text is small and sits on any colour people pick.
  const SOFT = WHITE === '#FFFFFF' ? WHITE : 'rgba(30,28,25,0.84)';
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
      // In a stack every card is as tall as the tallest, so a card behind never shows its text under the one in front.
      <Press onPress={open} style={[styles.hero, card, stacked ? styles.stacked : shadow]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Text variant="label" color={SOFT} numberOfLines={1} style={{ flexShrink: 1 }}>
            {next ? t('Next up') : item.category ? t(item.category) : ''}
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

  // On the shorter line, so a long date never cuts it off.
  const inCategory = category && item.category ? ` · ${t(item.category)}` : '';
  return (
    <SwipeToDelete onDelete={() => deleteCountdownWithUndo(item)}>
    <Press onPress={open} style={[styles.row, card, { opacity: past ? 0.75 : 1 }, shadow]}>
      <View style={[styles.tile, tile]}>
        <Glyph value={item.icon} size={20} color={WHITE} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text color={WHITE} style={{ fontSize: 16, fontWeight: '600' }} numberOfLines={1}>
          {item.title}
        </Text>
        {item.subtitle ? (
          <Text color={SOFT} style={{ fontSize: 13 }} numberOfLines={1}>
            {item.subtitle + inCategory}
          </Text>
        ) : null}
        <Text color={SOFT} style={{ fontSize: 13 }} numberOfLines={1}>
          {item.subtitle ? when : when + inCategory}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text color={WHITE} style={{ fontFamily: SERIF, fontSize: days === 0 ? 20 : 28, lineHeight: 30 }}>
          {big}
        </Text>
        {small ? (
          <Text color={SOFT} style={{ fontSize: 12, fontWeight: '500' }}>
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
  stacked: { flexGrow: 1 },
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
