import { StyleSheet } from 'react-native';

import { radius, space, useTheme } from '@/theme';

import { Glyph } from './Glyph';
import { Icon, type IconName } from './Icon';
import { Press } from './Pressable';
import { Text } from './Text';
import { t } from '@/lib/i18n';

export function Chip({
  label,
  selected,
  onPress,
  icon,
  glyph,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
  /** The icon of the habit, goal or list this chip stands for. `label` is then its name, shown as it is. */
  glyph?: string;
}) {
  const { c } = useTheme();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        { backgroundColor: selected ? c.accent : c.surface, borderColor: selected ? c.accent : c.border },
      ]}>
      {icon && <Icon name={icon} size={15} color={selected ? c.accentText : c.textMuted} />}
      {glyph ? <Glyph value={glyph} size={15} color={selected ? c.accentText : c.text} /> : null}
      <Text variant="small" color={selected ? c.accentText : c.text} style={{ fontWeight: '500' }}>
        {glyph === undefined ? t(label) : label}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.lg,
    height: 38,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
});
