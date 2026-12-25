import { todayKey } from '@/lib/dates';
import { uid } from '@/lib/id';

import { markActive } from './stats';
import { getState, setState } from '../store';
import { INBOX_LIST, type ReminderItem, type ReminderList } from '../types';

export function addReminder(input: { title: string; listId?: string; remindAt?: number | null; notes?: string; flagged?: boolean }): ReminderItem {
  const now = Date.now();
  const item: ReminderItem = {
    id: uid('r_'),
    createdAt: now,
    updatedAt: now,
    listId: input.listId ?? INBOX_LIST,
    title: input.title.trim(),
    notes: input.notes,
    done: false,
    remindAt: input.remindAt ?? null,
    ...(input.flagged ? { flagged: true } : null),
  };
  setState((s) => ({ reminders: [...s.reminders, item] }));
  return item;
}

export function updateReminder(id: string, patch: Partial<ReminderItem>) {
  setState((s) => ({ reminders: s.reminders.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: Date.now() } : r)) }));
}

export function toggleReminder(item: ReminderItem) {
  const done = !item.done;
  updateReminder(item.id, { done, doneAt: done ? Date.now() : null, snoozedUntil: null });
  if (done) markActive(todayKey());
  return done;
}

/** Put a grocery item in another aisle, and remember it for that item next time. */
export function setAisle(item: ReminderItem, aisle: string) {
  updateReminder(item.id, { aisle });
  const key = item.title.trim().toLowerCase();
  setState((s) => ({ settings: { ...s.settings, aisleMemory: { ...s.settings.aisleMemory, [key]: aisle } } }));
}

export function deleteReminder(id: string) {
  updateReminder(id, { deletedAt: Date.now() });
}

export function snoozeReminder(id: string, minutes: number) {
  updateReminder(id, { snoozedUntil: Date.now() + minutes * 60_000 });
}

/** "I'm on it" from a Relentless notification: stop the follow-ups. */
export function startReminder(id: string) {
  updateReminder(id, { startedAt: Date.now(), snoozedUntil: null });
}

/** Remove ticked items from a list (or every list). Returns their ids for undo. */
export function clearDone(listId?: string): string[] {
  const ids = getState()
    .reminders.filter((r) => r.done && !r.deletedAt && (!listId || r.listId === listId))
    .map((r) => r.id);
  const set = new Set(ids);
  const now = Date.now();
  setState((s) => ({ reminders: s.reminders.map((r) => (set.has(r.id) ? { ...r, deletedAt: now, updatedAt: now } : r)) }));
  return ids;
}

export function restoreReminders(ids: string[]) {
  const set = new Set(ids);
  setState((s) => ({ reminders: s.reminders.map((r) => (set.has(r.id) ? { ...r, deletedAt: null, updatedAt: Date.now() } : r)) }));
}

export function addList(name: string, icon = '📝'): ReminderList {
  const now = Date.now();
  const list: ReminderList = { id: uid('l_'), name: name.trim(), icon, createdAt: now, updatedAt: now };
  setState((s) => ({ lists: [...s.lists, list] }));
  return list;
}

/** Make a list a grocery list (grouped by aisle) or a regular one. */
export function setListType(id: string, type: 'groceries' | 'standard') {
  const now = Date.now();
  setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, type, updatedAt: now } : l)) }));
}

/** Give a list another icon. Its type is set along with it: without one it's guessed from the icon, and a new icon mustn't change how the list works. */
export function setListIcon(id: string, icon: string, type: 'groceries' | 'standard') {
  const now = Date.now();
  setState((s) => ({ lists: s.lists.map((l) => (l.id === id ? { ...l, icon, type, updatedAt: now } : l)) }));
}

/** Delete a list and its items (the main Reminders list can't be deleted). */
export function deleteList(id: string) {
  if (id === INBOX_LIST) return;
  const now = Date.now();
  setState((s) => ({
    lists: s.lists.map((l) => (l.id === id ? { ...l, deletedAt: now, updatedAt: now } : l)),
    reminders: s.reminders.map((r) => (r.listId === id && !r.deletedAt ? { ...r, deletedAt: now, updatedAt: now } : r)),
  }));
}
