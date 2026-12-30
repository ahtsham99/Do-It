import { formatLength } from '@/lib/dates';
import { t } from '@/lib/i18n';

import type { IconShortcut } from '../../../modules/icon-shortcuts/src/IconShortcutsModule';

/**
 * What the phone offers when you hold the Do It icon. iPhone shows four at
 * most, so New countdown stays inside the app.
 *
 * iPhone keeps the list it was last given until the app is opened again, so a
 * newer version of the app must still understand these links.
 */
export function iconShortcuts(focusMinutes: number): IconShortcut[] {
  return [
    { id: 'plan', title: t('New plan'), symbol: 'calendar.badge.plus', link: 'doit:///task?quick=1' },
    { id: 'habit', title: t('New habit'), symbol: 'flame', link: 'doit:///habit?quick=1' },
    { id: 'note', title: t('New note'), symbol: 'square.and.pencil', link: 'doit:///note?quick=1' },
    { id: 'timer', title: t('Start timer'), subtitle: formatLength(focusMinutes), symbol: 'timer', link: `doit:///focus?start=${focusMinutes}&quick=1` },
  ];
}
