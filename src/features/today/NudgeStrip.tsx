import { StyleSheet, View } from 'react-native';

import { Icon, Press, Text, type IconName } from '@/components/ui';
import { radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

export interface Nudge {
  key: string;
  icon: IconName;
  title: string;
  kind: 'accent' | 'danger' | 'warning';
  onPress?: () => void;
}

/** One quiet line for the most important nudge, so Today stays calm. */
export function NudgeStrip({ nudge, more, onMore }: { nudge: Nudge; more: number; onMore: () => void }) {
  const { c } = useTheme();
  const fg = { accent: c.accentInk, danger: c.danger, warning: c.warning }[nudge.kind];
  return (
    <View style={[styles.row, { borderTopColor: c.border }]}>
      <Press onPress={nudge.onPress} style={styles.strip} accessibilityRole="button">
        <Icon name={nudge.icon} size={16} color={fg} />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 14 }} tone="muted">
          {nudge.title}
        </Text>
        <Icon name="chevron-forward" size={14} color={c.outline} />
      </Press>
      {more > 0 && (
        <Press onPress={onMore} hitSlop={8} accessibilityLabel={t('{n} more', { n: more })} style={[styles.more, { backgroundColor: c.surfaceAlt }]}>
          <Text variant="small" tone="muted" style={{ fontWeight: '600', fontSize: 12 }}>
            +{more}
          </Text>
        </Press>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  strip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32 },
  more: { height: 26, minWidth: 34, paddingHorizontal: 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
