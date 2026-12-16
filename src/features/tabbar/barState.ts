import { makeMutable, withSpring } from 'react-native-reanimated';

/**
 * How folded the floating tab bar is: 0 = full (icons and names),
 * 1 = small icons-only pill while you scroll down a list.
 */
export const barFold = makeMutable(0);

// No overshoot: going past fully open or fully folded squeezes the names and the bar out of shape.
const SPRING = { damping: 22, stiffness: 240, mass: 0.9, overshootClamping: true };
const barTarget = makeMutable(0);

/** UI-thread version, for scroll handlers. */
export function foldBarOnUI(folded: boolean) {
  'worklet';
  const to = folded ? 1 : 0;
  // Only start a new spring when the target changes, so scrolling doesn't restart it every frame.
  if (barTarget.value === to) return;
  barTarget.value = to;
  barFold.value = withSpring(to, SPRING);
}

/** From the JS side (tab changes, the app tour). */
export function foldBar(folded: boolean) {
  const to = folded ? 1 : 0;
  if (barTarget.value === to) return;
  barTarget.value = to;
  barFold.value = withSpring(to, SPRING);
}
