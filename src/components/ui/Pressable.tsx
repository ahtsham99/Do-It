import * as Haptics from 'expo-haptics';
import { createContext, useContext } from 'react';
import { Keyboard, Platform, Pressable as RNPressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';

export function tap(kind: 'light' | 'medium' | 'success' = 'light') {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

/** While an item is lifted to be reordered, letting go must not also "tap" what's under the finger. */
let blocked = false;
let unblockTimer: ReturnType<typeof setTimeout> | null = null;
export function blockPresses(on: boolean) {
  if (unblockTimer) clearTimeout(unblockTimer);
  unblockTimer = null;
  if (on) blocked = true;
  // The release that ends a drag arrives just after the drop: unblock a moment later.
  else unblockTimer = setTimeout(() => (blocked = false), 250);
}

/**
 * Inside this, buttons leave the keyboard up (a note's toolbar, the quick-add
 * box's send button). Everywhere else, tapping any button puts it away.
 */
export const KeepKeyboard = createContext(false);

/** Pressable with a subtle press state and optional haptic. Tapping it puts the keyboard away. */
export function Press({
  style,
  haptic = true,
  onPress,
  keepKeyboard,
  fade = true,
  ...rest
}: Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  haptic?: boolean;
  keepKeyboard?: boolean;
  /** Dim while pressed. Off for Liquid Glass buttons: glass under a see-through parent stops drawing, and the glass gives its own press feedback. */
  fade?: boolean;
}) {
  const keep = useContext(KeepKeyboard) || keepKeyboard;
  return (
    <RNPressable
      {...rest}
      onPress={(e) => {
        if (blocked) return;
        if (!keep) Keyboard.dismiss();
        if (haptic) tap();
        onPress?.(e);
      }}
      style={({ pressed }) => [style, pressed && (fade ? styles.pressed : styles.pressedNoFade)]}
    />
  );
}

const styles = {
  pressed: { opacity: 0.65, transform: [{ scale: 0.98 }] },
  pressedNoFade: { transform: [{ scale: 0.98 }] },
} satisfies Record<string, ViewStyle>;
