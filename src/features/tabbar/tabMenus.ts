import { router } from 'expo-router';

import { isUpcoming } from '@/features/countdowns/logic';
import { ALL_FOLDERS, folderName } from '@/features/goals/FolderMenu';
import { recall } from '@/lib/uiMemory';
import { t } from '@/lib/i18n';
import { folderIdOf } from '@/store/actions/goalFolders';
import { byOrder } from '@/store/order';
import { getState } from '@/store/store';

import type { QuickItem } from './QuickMenu';
import { sendQuick } from './quick';

/**
 * What pops up when you press and hold a tab: jump straight to a view inside it.
 * `open` switches to the tab. An empty list means holding just opens the tab.
 */
export function tabMenu(name: string, open: () => void): { title?: string; items: QuickItem[] } {
  // Switch the tab's view first, then show the tab, so it appears already on the right view.
  const go = (channel: string, value: string) => () => {
    sendQuick(channel, value);
    open();
  };
  const s = getState();

  switch (name) {
    case 'index': {
      return {
        items: [
          { key: 'today', label: t('Today'), icon: 'sunny-outline', onPress: go('today', 'today') },
          { key: 'tomorrow', label: t('Tomorrow'), icon: 'moon-outline', onPress: go('today', 'tomorrow') },
          // Its own page over Today, so swipe back returns to the plan.
          { key: 'stats', label: t('Your progress'), icon: 'stats-chart-outline', onPress: () => (open(), router.push('/progress')) },
          // Last, so it sits nearest your thumb (the menu opens just above the bar).
          { key: 'plan', label: t('New plan'), icon: 'add', onPress: () => (open(), router.push('/task')) },
        ],
      };
    }
    case 'habits':
      return {
        items: [
          { key: 'streaks', label: t('Streaks'), icon: 'flame-outline', onPress: () => (open(), router.push('/streaks')) },
          // Last, so it sits nearest your thumb (like New plan on Today).
          { key: 'new', label: t('New habit'), icon: 'add', onPress: () => (open(), router.push('/habit')) },
        ],
      };
    case 'goals': {
      const folders = byOrder(s.goalFolders.filter((f) => !f.deletedAt));
      const goals = s.goals.filter((g) => !g.deletedAt && !g.completedAt);
      const picked = recall<string>('goals.folder', ALL_FOLDERS);
      const count = (id: string) => goals.filter((g) => folderIdOf(g, folders) === id).length;
      return {
        title: t('Folders'),
        items: [
          { key: ALL_FOLDERS, label: t('All'), icon: 'albums-outline', detail: goals.length ? String(goals.length) : undefined, selected: picked === ALL_FOLDERS, onPress: go('goals', ALL_FOLDERS) },
          ...folders.slice(0, 6).map<QuickItem>((f) => ({
            key: f.id,
            label: folderName(f),
            icon: 'folder-outline',
            detail: count(f.id) ? String(count(f.id)) : undefined,
            selected: picked === f.id,
            onPress: go('goals', f.id),
          })),
        ],
      };
    }
    case 'reminders': {
      const view = recall<string>('reminders.view', 'reminders');
      const open_ = s.reminders.filter((r) => !r.deletedAt && !r.done).length;
      const notes = s.notes.filter((n) => !n.deletedAt).length;
      const countdowns = s.countdowns.filter((x) => !x.deletedAt && isUpcoming(x)).length;
      return {
        items: [
          { key: 'reminders', label: t('Reminders'), icon: 'alarm-outline', detail: open_ ? String(open_) : undefined, selected: view !== 'countdowns', onPress: go('reminders', 'reminders') },
          { key: 'countdowns', label: t('Countdowns'), icon: 'hourglass-outline', detail: countdowns ? String(countdowns) : undefined, selected: view === 'countdowns', onPress: go('reminders', 'countdowns') },
          // Notes are their own page now, one tap from the Reminders tab.
          { key: 'notes', label: t('Notes'), icon: 'document-text-outline', detail: notes ? String(notes) : undefined, onPress: () => (open(), router.push('/notes')) },
        ],
      };
    }
    case 'focus': {
      // While a session runs, its kind can't change: holding just opens Focus.
      if (s.timer.status !== 'idle') return { items: [] };
      const kind = recall<string>('focus.kind', 'pomo');
      return {
        items: [
          { key: 'pomo', label: t('Pomo'), icon: 'timer-outline', selected: kind === 'pomo', onPress: go('focus', 'pomo') },
          { key: 'stopwatch', label: t('Stopwatch'), icon: 'stopwatch-outline', selected: kind === 'stopwatch', onPress: go('focus', 'stopwatch') },
          { key: 'timer', label: t('Timer'), icon: 'hourglass-outline', selected: kind === 'timer', onPress: go('focus', 'timer') },
        ],
      };
    }
    default:
      return { items: [] };
  }
}

/** One choice in the hold-+ menu. Each screen offers only what belongs to it. */
export const addItem = (key: string, label: string, icon: QuickItem['icon'], onPress: () => void, detail?: string): QuickItem => ({ key, label, icon, onPress, detail });
