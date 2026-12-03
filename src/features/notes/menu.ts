import { showDialog, showToast } from '@/components/ui';
import { deleteNoteWithUndo } from '@/features/delete/deleteWithUndo';
import { todayKey } from '@/lib/dates';
import { updateNote } from '@/store/actions/notes';
import { addTask } from '@/store/actions/tasks';
import type { Note } from '@/store/types';
import { t, tn } from '@/lib/i18n';

import { noteLabel, openItems } from './logic';

/** Each unticked checklist item becomes a plan for today. */
export function addOpenItemsToToday(note: Pick<Note, 'lines' | 'color'>) {
  const items = openItems(note);
  const date = todayKey();
  for (const l of items) addTask({ title: l.text.trim(), date, repeat: 'none', reminder: null, color: note.color ?? null });
  showToast(tn(items.length, 'Added {n} plan to today', 'Added {n} plans to today'), 'calendar-outline');
  return items.length;
}

/** Long-press menu for a note in the grid. */
export function noteMenu(note: Note) {
  const open = openItems(note).length;
  showDialog({
    title: noteLabel(note) || t('Note'),
    actions: [
      { label: note.pinned ? t('Unpin') : t('Pin to top'), onPress: () => updateNote(note.id, { pinned: !note.pinned }) },
      ...(open ? [{ label: t('Add unticked items to today'), onPress: () => addOpenItemsToToday(note) }] : []),
      { label: t('Delete note'), destructive: true, onPress: () => deleteNoteWithUndo(note, noteLabel(note)) },
    ],
  });
}
