import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';

import { useTabBarBottom, useTopInset } from '@/hooks/useTopInset';
import { TAB_BAR_SPACE, space, useTheme } from '@/theme';

import { Glow } from './Glow';
import { Icon } from './Icon';
import { Press } from './Pressable';
import { Text } from './Text';
import { TourSpot } from '@/features/tour/TourSpot';

export const MAX_WIDTH = 640;

/**
 * Standard tab screen: serif title with a quiet subtitle, optional round
 * actions on the right, and a scrolling body that clears the floating tab bar.
 */
export function Screen({
  title,
  subtitle,
  right,
  children,
  contentStyle,
  onTitlePress,
  titleTour,
  ...scrollProps
}: {
  title?: string;
  /** Makes the title a menu button (with a ▾), e.g. to switch folders. */
  onTitlePress?: () => void;
  /** Lets the app tour light up the title (see features/tour). */
  titleTour?: string;
  subtitle?: string;
  right?: ReactNode;
  children: ReactNode;
  contentStyle?: ScrollViewProps['contentContainerStyle'];
} & ScrollViewProps) {
  const { c } = useTheme();
  const tabBottom = useTabBarBottom();
  const top = useTopInset();
  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: top }]}>
      <Glow />
      <ScrollView keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: TAB_BAR_SPACE + tabBottom + space.lg }, contentStyle]}
        {...scrollProps}>
        {(title || right) && (
          <View style={styles.header}>
            <View style={{ flex: 1, gap: 4 }}>
              {title &&
                (onTitlePress ? (
                  <TourSpot id={titleTour} style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
                    <Press onPress={onTitlePress} accessibilityRole="button" accessibilityLabel={title} style={styles.titleButton}>
                      <Text variant="display" numberOfLines={1} style={{ flexShrink: 1 }}>
                        {title}
                      </Text>
                      <Icon name="chevron-down" size={20} color={c.text} />
                    </Press>
                  </TourSpot>
                ) : (
                  <Text variant="display">{title}</Text>
                ))}
              {subtitle && <Text tone="muted">{subtitle}</Text>}
            </View>
            {right && <View style={styles.right}>{right}</View>}
          </View>
        )}
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: {
    paddingHorizontal: space.lg,
    gap: space.md,
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.sm },
  titleButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%' },
  right: { flexDirection: 'row', gap: space.sm, marginLeft: space.md, paddingTop: 2 },
});
