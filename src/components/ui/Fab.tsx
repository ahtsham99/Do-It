import { StyleSheet, useWindowDimensions } from 'react-native';

import { dragQuickMenu, quickMenuOpen, releaseQuickMenu, showQuickMenu, type QuickItem } from '@/features/tabbar/QuickMenu';
import { TourSpot } from '@/features/tour/TourSpot';
import { useKeyboardVisible } from '@/hooks/useKeyboardVisible';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { TAB_BAR_SPACE, useTheme } from '@/theme';

import { layoutRTL, t } from '@/lib/i18n';

import { ScreenGlass, liquidGlass } from './Glass';
import { Icon, type IconName } from './Icon';
import { Press } from './Pressable';

/**
 * Round add button above the tab bar, bottom right unless `side` says left. `lift` raises it over other bottom controls. Hidden while the keyboard is up.
 * With `menu`, pressing and holding it pops up shortcuts (slide onto one and let go, or let go and tap).
 */
export function Fab({
  onPress,
  icon = 'add',
  label,
  lift = 0,
  side = 'right',
  tour,
  menu,
  page = false,
}: {
  /** On a page with no tab bar under it (Countdowns): sits near the bottom instead of above the bar. */
  page?: boolean;
  onPress: () => void;
  icon?: IconName;
  label: string;
  lift?: number;
  side?: 'left' | 'right';
  /** Lets the app tour light it up (see features/tour). */
  tour?: string;
  /** Shortcuts shown when it's pressed and held. */
  menu?: () => QuickItem[];
}) {
  const { c } = useTheme();
  const tabBottom = useTabBarBottom();
  // Stays behind the keyboard while typing, like the tab bar, instead of riding up with it.
  const typing = useKeyboardVisible();
  const { width } = useWindowDimensions();
  if (typing) return null;
  const bottom = (page ? 6 : TAB_BAR_SPACE - 4) + tabBottom + lift;
  // Right-to-left, the button is on the other side, and its menu goes with it.
  const atLeft = (side === 'left') !== layoutRTL();
  const onLongPress = menu
    ? () => showQuickMenu({ items: menu(), anchorX: atLeft ? 20 + 30 : width - 20 - 30, bottom: bottom + 60 + 10 })
    : undefined;
  return (
    // The outer box holds the position, so the tour can measure it.
    <TourSpot id={tour} style={[styles.spot, side === 'left' ? styles.left : styles.right, { bottom }]}>
      <Press
        onPress={onLongPress ?? onPress}
        onLongPress={onLongPress}
        delayLongPress={320}
        onPressMove={menu ? (e) => quickMenuOpen() && dragQuickMenu(e.nativeEvent.pageX, e.nativeEvent.pageY) : undefined}
        onTouchEnd={menu ? () => quickMenuOpen() && releaseQuickMenu() : undefined}
        onTouchCancel={menu ? () => quickMenuOpen() && releaseQuickMenu() : undefined}
        accessibilityHint={menu ? t('Press and hold for shortcuts') : undefined}
        accessibilityLabel={label}
        accessibilityRole="button"
        fade={!liquidGlass}
        style={[styles.fab, { backgroundColor: liquidGlass ? undefined : c.accent, boxShadow: `0px 8px 20px ${c.shadow}` }]}>
        {/* iOS 26+: Liquid Glass tinted with the app colour, which wobbles and lights up under your finger. */}
        {liquidGlass && <ScreenGlass radius={30} tint={c.accent} interactive fallbackColor={c.accent} />}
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
  left: { start: 20 },
  right: { end: 20 },
});
