import { useNavigation } from 'expo-router';
import { useEffect } from 'react';

/**
 * For something you drag sideways. While it's on a page, only a swipe from the very edge of the screen goes back, as
 * before iOS 26. (In the simulator not even that one does: the arrow at the top still works.)
 *
 * From iOS 26 on, a sideways drag that starts anywhere on a page swipes it back, and iOS takes the finger away from what
 * it landed on: a slider lets go and the page moves instead. iOS picks the touches it wants as they land, so this has to
 * be set by then. Setting it once the slider has the finger is too late.
 */
export function useSwipeBackFromEdgeOnly() {
  const navigation = useNavigation();
  useEffect(() => {
    navigation.setOptions({ fullScreenGestureEnabled: false });
    return () => navigation.setOptions({ fullScreenGestureEnabled: undefined });
  }, [navigation]);
}
