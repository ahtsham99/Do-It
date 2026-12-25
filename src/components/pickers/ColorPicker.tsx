import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Press } from '@/components/ui';
import { NIGHT_COLORS, PREMIUM_COLORS, space, useTheme } from '@/theme';

import { AnyColorInput, hasSystemColorPicker } from './AnyColorInput';
import { t } from '@/lib/i18n';

/**
 * Colour swatches, plus "Pick any colour…" (the system colour picker) under
 * them. A colour from the system picker shows as its own swatch at the end.
 */
export function ColorPicker({ colors, value, onChange, children, anyColor = true }: { colors: string[]; value: string; onChange: (c: string) => void; children?: ReactNode; anyColor?: boolean }) {
  const { c, paint } = useTheme();
  const isCustom = /^#[0-9a-f]{6}$/i.test(value) && !colors.some((col) => col.toLowerCase() === value.toLowerCase()) && !PREMIUM_SHADES.has(value.toLowerCase());
  return (
    <View style={{ gap: space.md }}>
      <View style={styles.grid}>
        {colors.map((col) => (
          <Press
            key={col}
            onPress={() => onChange(col)}
            accessibilityLabel={t('Colour {color}', { color: col })}
            accessibilityState={{ selected: col.toLowerCase() === value.toLowerCase() }}
            style={[styles.swatch, { borderColor: col.toLowerCase() === value.toLowerCase() ? c.text : 'transparent' }]}>
            <View style={[styles.swatchInner, { backgroundColor: paint(col) }]} />
          </Press>
        ))}
        {children}
        {isCustom && (
          <View accessibilityLabel={t('Colour {color}', { color: value })} accessibilityState={{ selected: true }} style={[styles.swatch, { borderColor: c.text }]}>
            <View style={[styles.swatchInner, { backgroundColor: value }]} />
          </View>
        )}
      </View>
      {anyColor && hasSystemColorPicker && <AnyColorInput value={/^#[0-9a-f]{6}$/i.test(value) ? value : colors[0]} onChange={onChange} />}
    </View>
  );
}

const PREMIUM_SHADES = new Set(PREMIUM_COLORS.map((k) => NIGHT_COLORS[k].shades![2].toLowerCase()));

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 2.5, padding: 3 },
  swatchInner: { flex: 1, borderRadius: 17 },
});
