import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Glyph, Label, Press, Text } from '@/components/ui';
import { t } from '@/lib/i18n';
import { plainIcon } from '@/lib/glossyIcons';
import { useEntitlements } from '@/lib/premium';
import { radius, space, useTheme } from '@/theme';

import { FAVOURITES } from './favourites';
import { nicest } from './iconCatalog';
import { openIconPicker, type IconRequest } from './iconPick';

/** The Icon part of a habit's or goal's page: favourites to pick straight away, and "See all" for every icon. */
export function IconSection(request: IconRequest) {
  const { kind, value, color, onPick } = request;
  const { c } = useTheme();
  const unlocked = useEntitlements().has('premiumIcons');
  const favourites = FAVOURITES[kind].map((i) => nicest(i, unlocked));
  // An icon from outside the favourites joins them, and stays while you try others.
  const [own, setOwn] = useState(value);
  if (value !== own && !favourites.includes(value)) setOwn(value);
  const picks = !own || favourites.includes(own) ? favourites : [own, ...favourites.slice(0, -1)];
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.head}>
        <Label>{t('Icon')}</Label>
        <Press onPress={() => openIconPicker(request)} hitSlop={12} accessibilityRole="button">
          <Text variant="small" color={c.accentInk} style={{ fontWeight: '600' }}>
            {t('See all ›')}
          </Text>
        </Press>
      </View>
      <View style={styles.grid}>
        {picks.map((i) => (
          <Press
            key={i}
            onPress={() => onPick(i)}
            accessibilityRole="button"
            accessibilityLabel={plainIcon(i).replace(/-outline$/, '')}
            accessibilityState={{ selected: i === value }}
            style={[styles.cell, { backgroundColor: c.surfaceAlt, borderColor: i === value ? color : 'transparent' }]}>
            <Glyph value={i} size={22} color={c.text} />
          </Press>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
