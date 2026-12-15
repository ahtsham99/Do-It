import { router } from 'expo-router';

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
      const mode = recall<string>('main.mode', 'plan');
      return {
        items: [
          { key: 'today', label: t('Today'), icon: 'sunny-outline', selected: mode !== 'stats', onPress: go('today', 'today') },
          { key: 'tomorrow', label: t('Tomorrow'), icon: 'moon-outline', onPress: go('today', 'tomorrow') },
          { key: 'stats', label: t('Your progress'), icon: 'stats-chart-outline', selected: mode === 'stats', onPress: go('today', 'stats') },
        ],
      };
    }
    case 'habits':
      return {
        items: [
          { key: 'new', label: t('New habit'), icon: 'add', onPress: () => (open(), router.push('/habit')) },
          { key: 'streaks', label: t('Streaks'), icon: 'flame-outline', onPress: () => (open(), router.push('/streaks')) },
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
          { key: 'countdowns', label: t('Countdowns'), icon: 'hourglass-outline', onPress: () => router.navigate('/countdowns') },
        ],
      };
    }
    case 'reminders': {
      const view = recall<string>('reminders.view', 'reminders');
      const open_ = s.reminders.filter((r) => !r.deletedAt && !r.done).length;
      const notes = s.notes.filter((n) => !n.deletedAt).length;
      return {
        items: [
          { key: 'reminders', label: t('Reminders'), icon: 'alarm-outline', detail: open_ ? String(open_) : undefined, selected: view !== 'notes', onPress: go('reminders', 'reminders') },
          { key: 'notes', label: t('Notes'), icon: 'document-text-outline', detail: notes ? String(notes) : undefined, selected: view === 'notes', onPress: go('reminders', 'notes') },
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

/**
 * What pops up when you press and hold the + button: add anything from anywhere.
 * `first` is what this screen's + adds, so it leads the list; `onFirst` is how
 * this screen adds it (e.g. into the open folder).
 */
export function addMenu(first: 'habit' | 'goal' | 'reminder' | 'note' | 'countdown', onFirst?: () => void): QuickItem[] {
  const all: Record<string, QuickItem> = {
    plan: { key: 'plan', label: t('New plan'), icon: 'checkmark-circle-outline', onPress: () => router.push('/task') },
    habit: { key: 'habit', label: t('New habit'), icon: 'flame-outline', onPress: () => router.push('/habit') },
    goal: { key: 'goal', label: t('New goal'), icon: 'flag-outline', onPress: () => router.push('/goal') },
    reminder: { key: 'reminder', label: t('New reminder'), icon: 'alarm-outline', onPress: () => router.push({ pathname: '/reminder', params: { quick: '1' } }) },
    note: { key: 'note', label: t('New note'), icon: 'document-text-outline', onPress: () => router.push('/note') },
    countdown: { key: 'countdown', label: t('New countdown'), icon: 'hourglass-outline', onPress: () => router.push('/countdown') },
  };
  const order = ['plan', 'habit', 'goal', 'reminder', 'note', 'countdown'].filter((k) => k !== first);
  return [{ ...all[first], onPress: onFirst ?? all[first].onPress }, ...order.map((k) => all[k])];
}
