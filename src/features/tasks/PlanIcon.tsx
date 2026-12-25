import { View, type StyleProp, type ViewStyle } from 'react-native';

import { Glyph, glyphBox } from '@/components/ui';
import type { Task } from '@/store/types';

/**
 * A plan's icon, for beside its title. Nothing when it has none, so a plan
 * without one looks the way it always has. `faded` for done and missed plans.
 */
export function PlanIcon({ task, size, color, faded, style }: { task: Task; size: number; color?: string; faded?: boolean; style?: StyleProp<ViewStyle> }) {
  if (!task.icon) return null;
  return (
    // Only a picture of what the title already says, so screen readers skip it. As wide for every kind of icon, so the titles in a list line up.
    <View aria-hidden pointerEvents="none" style={[{ width: glyphBox(size), alignItems: 'center' }, faded && { opacity: 0.5 }, style]}>
      <Glyph value={task.icon} size={size} color={color} />
    </View>
  );
}
