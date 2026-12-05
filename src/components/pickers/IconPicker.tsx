import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Glyph, Icon, Press, Text, showDialog } from '@/components/ui';
import { showLockedPremium, useEntitlements } from '@/lib/premium';
import { NIGHT_COLORS, PREMIUM_COLORS, radius, space, useTheme } from '@/theme';

import { AnyColorInput, hasSystemColorPicker } from './AnyColorInput';
import { t } from '@/lib/i18n';

export function IconPicker({
  icons,
  value,
  color,
  onChange,
}: {
  icons: string[];
  value: string;
  color: string;
  onChange: (i: string) => void;
}) {
  const { c } = useTheme();
  const { has } = useEntitlements();
  const unlocked = has('premiumIcons');
  return (
    <View style={{ gap: space.md }}>
    <View style={styles.grid}>
      {icons.map((i) => {
        const sel = i === value;
        return (
          <Press
            key={i}
            onPress={() => onChange(i)}
            accessibilityLabel={i}
            accessibilityState={{ selected: sel }}
            style={[styles.cell, { backgroundColor: c.surfaceAlt, borderColor: sel ? color : 'transparent' }]}>
            <Glyph value={i} size={22} color={c.textMuted} />
          </Press>
        );
      })}
    </View>
    {showLockedPremium(unlocked) && (
    <>
    {/* Premium set: shown locked on the free plan. */}
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Icon name="diamond-outline" size={14} color={c.flame} />
      <Text variant="caption" tone="muted" style={{ textTransform: 'uppercase', fontSize: 11 }}>
        {t('Premium icons')}
      </Text>
    </View>
    <View style={styles.grid}>
      {PREMIUM_ICONS.map((i) => {
        const sel = i === value;
        return (
          <Press
            key={i}
            onPress={() =>
              unlocked
                ? onChange(i)
                : showDialog({
                    title: t('Premium icons'),
                    message: t('More icons are coming with Do It Premium. Everything you use today stays free.'),
                    actions: [{ label: t('Sounds good'), onPress: () => {} }],
                  })
            }
            accessibilityLabel={unlocked ? i : t('{i}, premium', { i })}
            accessibilityState={{ selected: sel }}
            style={[styles.cell, { backgroundColor: c.surfaceAlt, borderColor: sel ? color : 'transparent', opacity: unlocked ? 1 : 0.55 }]}>
            <Glyph value={i} size={22} color={c.textMuted} />
            {!unlocked && (
              <View style={[styles.lock, { backgroundColor: c.surface, borderColor: c.border }]}>
                <Icon name="lock-closed" size={9} color={c.textMuted} />
              </View>
            )}
          </Press>
        );
      })}
    </View>
    </>
    )}
    </View>
  );
}

/** Extra icons for the paid tier. */
export const PREMIUM_ICONS = ['🕌', '🌙', '🕯️', '🎄', '🎃', '🏛️', '👶', '💒', '🏝️', '🗼', '🎡', '🎤', '🎨', '🧳', '🏁', '💎', '🌸', '🦋', '🐶', '🐱', '⚡', '🔥', '🌍', '👑'];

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
  cell: { width: 48, height: 48, borderRadius: radius.md, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  lock: { position: 'absolute', right: -3, top: -3, width: 16, height: 16, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 38, height: 38, borderRadius: 19, borderWidth: 2.5, padding: 3 },
  swatchInner: { flex: 1, borderRadius: 17 },
});
