import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Glyph, Icon, Press } from '@/components/ui';
import { t } from '@/lib/i18n';
import { useTheme } from '@/theme';

import { openIconPicker, type IconRequest } from './iconPick';

/** An item's icon beside its name on its page. Tap it to choose from every icon; without one yet, it offers to add one. */
export function IconTile({ ink, style, ...request }: IconRequest & { /** Colour of a line icon. */ ink: string; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  const { value } = request;
  return (
    <Press onPress={() => openIconPicker(request)} accessibilityRole="button" accessibilityLabel={value ? t('Change icon') : t('Add an icon')} style={[styles.tile, style]}>
      {value ? <Glyph value={value} size={26} color={ink} /> : <Icon name="happy-outline" size={26} color={ink} />}
      <View style={[styles.badge, { backgroundColor: c.surface, borderColor: c.outline }]}>
        <Icon name={value ? 'pencil' : 'add'} size={value ? 10 : 13} color={c.text} />
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  tile: { width: 58, height: 58, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', right: -5, bottom: -5, width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
