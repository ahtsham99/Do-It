import { uid } from '@/lib/id';
import type { Note, NoteLine } from '@/store/types';

export const newLine = (kind: NoteLine['kind'] = 'text', text = ''): NoteLine => ({ id: uid('l_'), kind, text, ...(kind === 'check' ? { done: false } : null) });

export const isEmptyNote = (n: Pick<Note, 'title' | 'lines'>) => !n.title.trim() && n.lines.every((l) => !l.text.trim());

/** Checklist items not yet ticked (the ones worth turning into plans). */
export const openItems = (n: Pick<Note, 'lines'>) => n.lines.filter((l) => l.kind === 'check' && !l.done && l.text.trim());

export function checkProgress(n: Pick<Note, 'lines'>) {
  const items = n.lines.filter((l) => l.kind === 'check' && l.text.trim());
  return { done: items.filter((l) => l.done).length, total: items.length };
}

export function matchesNote(n: Note, q: string) {
  const s = q.trim().toLowerCase();
  return !s || n.title.toLowerCase().includes(s) || n.lines.some((l) => l.text.toLowerCase().includes(s));
}

/** Pinned first, then the most recently written. */
export const sortNotes = (notes: Note[]) =>
  [...notes].sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (b.editedAt ?? b.createdAt) - (a.editedAt ?? a.createdAt));

/** Rough height, to balance the two columns. */
export const noteWeight = (n: Note) => 2 + n.lines.slice(0, 7).reduce((w, l) => w + (l.kind === 'text' ? Math.min(3, 1 + Math.floor(l.text.length / 22)) : 1), 0);

/** A short title for a note without one: its first words. */
export function noteLabel(n: Pick<Note, 'title' | 'lines'>) {
  if (n.title.trim()) return n.title.trim();
  const first = n.lines.find((l) => l.text.trim())?.text.trim() ?? '';
  return first.split('\n')[0];
}

/** "doit:///note?quick=1" (the Notes widget's "New idea"): a new note, keyboard up. */
export const isQuickNoteUrl = (url: string | null | undefined) => !!url && /^[^?#]*\/note\?(?:[^#]*&)?quick=1(?:&|#|$)/.test(url) && !/[?&]id=/.test(url);
