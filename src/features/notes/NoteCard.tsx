import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon, Press, SqueezePress, Text } from '@/components/ui';
import { toggleNoteLine } from '@/store/actions/notes';
import type { Note } from '@/store/types';
import { cardShadow, hexAlpha, radius, space, useTheme, wash } from '@/theme';
import { t, tn } from '@/lib/i18n';

import { checkProgress } from './logic';

const PREVIEW = 7;

/** A note in the grid: title, the first few lines, and tickable checklist items. */
export function NoteCard({ note, onMenu }: { note: Note; onMenu: () => void }) {
  const { c, paint, dark } = useTheme();
  // Colour stays calm here (a soft wash and a dot); solid colour is for the day's timeline.
  const tint = note.color ? paint(note.color) : null;
  const ink = c.text;
  const soft = c.textMuted;
  const lines = note.lines.filter((l) => l.text.trim());
  const shown = lines.slice(0, PREVIEW);
  const more = lines.length - shown.length;
  const prog = checkProgress(note);

  return (
    <SqueezePress
      onPress={() => router.push({ pathname: '/note', params: { id: note.id } })}
      onLongPress={onMenu}
      accessibilityRole="button"
      accessibilityLabel={note.title || t('Note')}
      style={[
        styles.card,
        tint
          ? { backgroundColor: wash(c.surface, tint, dark ? 0.22 : 0.1), borderColor: wash(c.border, tint, dark ? 0.4 : 0.25) }
          : { backgroundColor: c.surface, borderColor: c.border, ...cardShadow(c) },
      ]}>
      {(note.title.trim() || note.pinned) && (
        <View style={styles.head}>
          {tint && <View style={[styles.dot, { backgroundColor: tint }]} />}
          {!!note.title.trim() && (
            <Text numberOfLines={2} color={ink} style={styles.title}>
              {note.title.trim()}
            </Text>
          )}
          {note.pinned && (
            <View style={{ marginStart: 'auto' }}>
              <Icon name="pin" size={14} color={soft} />
            </View>
          )}
        </View>
      )}
      {shown.map((l) =>
        l.kind === 'text' ? (
          <Text key={l.id} numberOfLines={3} color={soft} style={styles.body}>
            {l.text.trim()}
          </Text>
        ) : (
          <View key={l.id} style={styles.item}>
            <Press
              haptic
              hitSlop={8}
              onPress={() => toggleNoteLine(note.id, l.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: !!l.done }}
              accessibilityLabel={l.text}
              style={[styles.tick, { borderColor: l.done ? (tint ?? c.accent) : soft, backgroundColor: l.done ? (tint ?? c.accent) : 'transparent' }]}>
              {l.done && <Icon name="checkmark" size={11} color="#FFFFFF" />}
            </Press>
            <Text
              numberOfLines={2}
              color={l.done ? c.textMuted : ink}
              style={[styles.body, { flex: 1 }, l.done && { textDecorationLine: 'line-through' }]}>
              {l.text.trim()}
            </Text>
          </View>
        ),
      )}
      {(more > 0 || prog.total > 0) && (
        <View style={styles.foot}>
          {prog.total > 0 && (
            <View style={[styles.chip, { backgroundColor: tint ? hexAlpha(tint, 0.16) : c.surfaceAlt }]}>
              <Icon name="checkmark-done" size={12} color={soft} />
              <Text color={soft} style={styles.chipText}>
                {t('{done} of {total}', { done: prog.done, total: prog.total })}
              </Text>
            </View>
          )}
          {more > 0 && (
            <Text color={soft} style={styles.chipText}>
              {tn(more, '+{n} more line', '+{n} more lines')}
            </Text>
          )}
        </View>
      )}
    </SqueezePress>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.md + 2, gap: 6 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  title: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  body: { fontSize: 14, lineHeight: 19 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  tick: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, marginTop: 1.5, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  chipText: { fontSize: 12, fontWeight: '500' },
});
