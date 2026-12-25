import { router } from 'expo-router';
import { useEffect } from 'react';

import { useNudges } from '@/features/nudges/useNudges';
import { useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';

/** The streak that reaches the summit: a year without stopping. */
export const SUMMIT_DAYS = 365;

/** Opens the Day 365 moment once, the first time the streak reaches a year. */
export function SummitWatcher() {
  const { streak } = useNudges();
  const { onboarded } = useSettings();
  const shown = useStore((s) => !!s.stats.summitShownAt);
  useEffect(() => {
    if (!onboarded || shown || streak < SUMMIT_DAYS) return;
    // Let the app settle (opening animation, the tick that did it) first.
    const id = setTimeout(() => router.push('/summit'), 1200);
    return () => clearTimeout(id);
  }, [onboarded, shown, streak]);
  return null;
}
