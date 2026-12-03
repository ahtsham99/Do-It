import { uid } from '@/lib/id';

import { setState } from '../store';
import type { Note, NoteLine } from '../types';

export type NoteInput = Pick<Note, 'title' | 'lines'> & Partial<Pick<Note, 'color' | 'pinned'>>;

export function addNote(input: NoteInput): Note {
  const now = Date.now();
  const note: Note = { id: uid('n_'), createdAt: now, updatedAt: now, editedAt: now, ...input };
  setState((s) => ({ notes: [...s.notes, note] }));
  return note;
}

/** `edited` marks a change to the words, which moves the note to the top. */
export function updateNote(id: string, patch: Partial<Note>, edited = false) {
  const now = Date.now();
  setState((s) => ({
    notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: now, ...(edited ? { editedAt: now } : null) } : n)),
  }));
}

export function toggleNoteLine(id: string, lineId: string) {
  setState((s) => ({
    notes: s.notes.map((n) =>
      n.id === id
        ? { ...n, updatedAt: Date.now(), lines: n.lines.map((l: NoteLine) => (l.id === lineId ? { ...l, done: !l.done } : l)) }
        : n,
    ),
  }));
}

export function deleteNote(id: string) {
  updateNote(id, { deletedAt: Date.now() });
}
