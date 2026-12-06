import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Empty, Field, Text } from '@/components/ui';
import { NoteCard } from '@/features/notes/NoteCard';
import { noteMenu } from '@/features/notes/menu';
import { matchesNote, noteWeight, sortNotes } from '@/features/notes/logic';
import type { Note } from '@/store/types';
import { space } from '@/theme';
import { t } from '@/lib/i18n';

/** Split notes into two columns of about the same height, keeping their order. */
function columns(notes: Note[]) {
  const cols: [Note[], Note[]] = [[], []];
  const h = [0, 0];
  for (const n of notes) {
    const i = h[0] <= h[1] ? 0 : 1;
    cols[i].push(n);
    h[i] += noteWeight(n);
  }
  return cols;
}

/** The notes grid (pinned first), shown under Reminders → Notes. */
export function NotesBody({ notes, searching, query, setQuery, onAdd }: { notes: Note[]; searching: boolean; query: string; setQuery: (q: string) => void; onAdd: () => void }) {
  const { pinned, rest } = useMemo(() => {
    const visible = sortNotes(notes.filter((n) => matchesNote(n, query)));
    return { pinned: visible.filter((n) => n.pinned), rest: visible.filter((n) => !n.pinned) };
  }, [notes, query]);

  const grid = (list: Note[]) => (
    <View style={styles.grid}>
      {columns(list).map((col, i) => (
        <View key={i} style={styles.col}>
          {col.map((n) => (
            <NoteCard key={n.id} note={n} onMenu={() => noteMenu(n)} />
          ))}
        </View>
      ))}
    </View>
  );

  const heading = (label: string, n: number) => (
    <Text variant="small" tone="muted" style={styles.heading}>
      {label} <Text variant="small" tone="faint">{n}</Text>
    </Text>
  );

  return (
    <>
      {searching && <Field placeholder={t('Search notes…')} value={query} onChangeText={setQuery} autoFocus />}

      {notes.length === 0 ? (
        <Empty icon="document-text-outline" title={t('No notes yet')} body={t('Keep recipes, packing lists, ideas and anything else that isn’t a plan.')} action={t('New note')} onAction={onAdd} />
      ) : pinned.length + rest.length === 0 ? (
        <Text tone="muted" style={{ textAlign: 'center', paddingVertical: space.xl }}>
          {t('No matches.')}
        </Text>
      ) : (
        <>
          {pinned.length > 0 && (
            <View style={{ gap: space.sm }}>
              {heading(t('Pinned'), pinned.length)}
              {grid(pinned)}
            </View>
          )}
          {rest.length > 0 && (
            <View style={{ gap: space.sm }}>
              {pinned.length > 0 && heading(t('Notes'), rest.length)}
              {grid(rest)}
            </View>
          )}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  col: { flex: 1, gap: space.md, minWidth: 0 },
  heading: { fontWeight: '600', paddingHorizontal: 4 },
});
