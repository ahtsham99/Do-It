import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { space, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Press } from './Pressable';
import { useSheetClose } from './SheetScreen';
import { Text } from './Text';
import { t } from '@/lib/i18n';

/**
 * Header for editor sheets: Cancel · Title · Save. Without `onSave` it's the
 * header of a page (Profile, Fonts, Widgets…): a back arrow · Title, like iOS.
 */
export function SheetHeader({
  title,
  onSave,
  saveLabel = t('Save'),
  canSave = true,
  cancelLabel = t('Cancel'),
}: {
  title: string;
  onSave?: () => void;
  saveLabel?: string;
  canSave?: boolean;
  cancelLabel?: string;
}) {
  const { c } = useTheme();
  const sheetClose = useSheetClose();
  const leave = () => (sheetClose ? sheetClose() : router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <View style={[styles.wrap, { borderBottomColor: c.border }]}>
      {onSave ? (
        <Press onPress={leave} hitSlop={10} style={styles.side}>
          <Text tone="muted">{t(cancelLabel)}</Text>
        </Press>
      ) : (
        <Press onPress={leave} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Back')} style={[styles.side, styles.back]}>
          <Icon name="chevron-back" size={26} color={c.accentInk} />
        </Press>
      )}
      <Text variant="bodyStrong">{t(title)}</Text>
      <Press onPress={onSave} disabled={!canSave || !onSave} hitSlop={10} style={[styles.side, { alignItems: 'flex-end' }]}>
        <Text tone="accent" style={{ fontWeight: '600', opacity: canSave ? 1 : 0.35 }}>
          {onSave ? t(saveLabel) : ''}
        </Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    height: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  side: { minWidth: 64 },
  // The arrow keeps its own width: in a wider box, turning it round (Arabic, Urdu) would move it to the box's other end.
  back: { marginStart: -8, alignItems: 'flex-start' },
});
