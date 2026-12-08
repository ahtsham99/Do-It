import { StyleSheet } from 'react-native';

import { TourSpot } from '@/features/tour/TourSpot';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { TAB_BAR_SPACE, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Press } from './Pressable';

/** Round add button above the tab bar, bottom right unless `side` says left. `lift` raises it over other bottom controls. Hidden while the keyboard is up. */
export function Fab({
  onPress,
  icon = 'add',
  label,
  lift = 0,
  side = 'right',
  tour,
}: {
  onPress: () => void;
  icon?: IconName;
  label: string;
  lift?: number;
  side?: 'left' | 'right';
  /** Lets the app tour light it up (see features/tour). */
  tour?: string;
}) {
  const { c } = useTheme();
  const tabBottom = useTabBarBottom();
  // Stays behind the keyboard while typing, like the tab bar, instead of riding up with it.
  const typing = useKeyboardVisible();
  if (typing) return null;
  return (
    // The outer box holds the position, so the tour can measure it.
    <TourSpot id={tour} style={[styles.spot, side === 'left' ? styles.left : styles.right, { bottom: TAB_BAR_SPACE + tabBottom - 4 + lift }]}>
      <Press
        onPress={onPress}
        accessibilityLabel={label}
        accessibilityRole="button"
        style={[styles.fab, { backgroundColor: c.accent, boxShadow: `0px 8px 20px ${c.shadow}` }]}>
        <Icon name={icon} size={28} color={c.accentText} />
      </Press>
    </TourSpot>
  );
}

const styles = StyleSheet.create({
  spot: { position: 'absolute', width: 60, height: 60 },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  left: { left: 20 },
  right: { right: 20 },
});
