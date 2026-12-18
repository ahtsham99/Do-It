import { useWindowDimensions } from 'react-native';

/**
 * Wider than any normal iPhone (the biggest is 440 points): the inner screen
 * of a foldable iPhone when it's open (about 904 × 640 points, either way up).
 * Folded, or on a normal phone, this is always false.
 */
export const WIDE_MIN = 600;

export function useWide() {
  return useWindowDimensions().width >= WIDE_MIN;
}
