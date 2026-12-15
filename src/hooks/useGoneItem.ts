import { router, type Href } from 'expo-router';
import { useEffect, useState } from 'react';

import { showToast } from '@/components/ui';
import { t } from '@/lib/i18n';

/**
 * An editor opened for something that's no longer there (an old notification,
 * a widget, or a link to an item deleted since) says so and closes, instead of
 * quietly showing an empty "New …" form. Only checked when the editor opens, so
 * deleting from inside the editor closes it as before.
 */
export function useGoneItem(id: string | undefined, found: boolean, fallback: Href) {
  const [gone] = useState(!!id && !found);
  useEffect(() => {
    if (!gone) return;
    showToast(t('That was deleted.'), 'trash-outline');
    if (router.canGoBack()) router.back();
    else router.replace(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return gone;
}
