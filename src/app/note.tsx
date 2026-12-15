import * as Linking from 'expo-linking';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from 'react';
import { AppState, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { ColorPicker, PremiumColorDots } from '@/components/pickers';
import { Checkbox, Icon, IconButton, KeepKeyboard, Press, Text, resolveFont, showDialog } from '@/components/ui';
import { deleteNoteWithUndo } from '@/features/delete/deleteWithUndo';
import { addOpenItemsToToday } from '@/features/notes/menu';
import { isEmptyNote, isQuickNoteUrl, newLine, noteLabel, openItems } from '@/features/notes/logic';
import { useGoneItem } from '@/hooks/useGoneItem';
import { useTopInset } from '@/hooks/useTopInset';
import { isRTL, t } from '@/lib/i18n';
import { addNote, deleteNote, updateNote } from '@/store/actions/notes';
import { getState } from '@/store/store';
import type { NoteLine } from '@/store/types';
import { SWATCHES, hexAlpha, space, useTheme } from '@/theme';

type Input = ComponentRef<typeof TextInput> & { setSelectionRange?: (a: number, b: number) => void };

/** A text box that grows with its text (web text areas don't on their own). */
function GrowInput({ inputRef, style, value, ...props }: TextInputProps & { inputRef?: (el: Input | null) => void }) {
  const own = useRef<Input | null>(null);
  const { fonts } = useTheme();
  // Web: size to the text every time it changes, shrinking as well as growing.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const el = own.current as unknown as HTMLTextAreaElement | null;
    if (!el?.style) return;
    el.style.height = '0px';
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  return (
    <TextInput
      ref={(el) => {
        own.current = el as Input | null;
        inputRef?.(el as Input | null);
      }}
      multiline
      // Web text areas start two rows tall; start at one and grow from there.
      {...(Platform.OS === 'web' ? ({ rows: 1 } as object) : null)}
      scrollEnabled={false}
      value={value}
      style={resolveFont(style, fonts)}
      {...props}
    />
  );
}

/**
 * The note screen. A new note link (the Notes widget's "New idea") that
 * arrives while a new note is already open starts a fresh one, so each tap is
 * a clean page for the next idea. The last one is already saved.
 */
export default function NoteScreen() {
  const { id, quick } = useLocalSearchParams<{ id?: string; quick?: string }>();
  const focused = useIsFocused();
  const live = useRef(focused);
  useEffect(() => {
    live.current = focused;
  }, [focused]);
  const [fresh, setFresh] = useState(0);
  useEffect(() => {
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (live.current && isQuickNoteUrl(url)) setFresh((n) => n + 1);
    });
    return () => sub.remove();
  }, []);
  return <NoteEditor key={`${id ?? 'new'}:${fresh}`} id={id} quick={quick === '1'} />;
}

/**
 * Writing a note. Saves as you type. Each line is either text or a checklist
 * item; Enter on an item starts the next one, Enter on an empty one ends the list.
 */
function NoteEditor({ id, quick }: { id?: string; quick: boolean }) {
  const { c, paint, dark, fonts } = useTheme();
  const top = useTopInset();
  const [initial] = useState(() => getState().notes.find((n) => n.id === id && !n.deletedAt));
  useGoneItem(id, !!initial, { pathname: '/reminders', params: { view: 'notes' } });

  const noteId = useRef<string | null>(initial?.id ?? null);
  const [title, setTitle] = useState(initial?.title ?? '');
  const [lines, setLines] = useState<NoteLine[]>(() => (initial?.lines.length ? initial.lines : [newLine()]));
  const [color, setColor] = useState<string | null>(initial?.color ?? null);
  const [pinned, setPinned] = useState(!!initial?.pinned);
  const [palette, setPalette] = useState(false);
  const focused = useRef<string | null>(null);
  const inputs = useRef(new Map<string, Input | null>());
  const pending = useRef<{ id: string; at: 'end' | 'start' } | null>(null);

  // Save as you type: create the note once it has words, then keep it up to date.
  const latest = useRef({ title, lines });
  const started = useRef(false);
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      return;
    }
    latest.current = { title, lines };
    if (noteId.current) updateNote(noteId.current, { title, lines }, true);
    else if (!isEmptyNote({ title, lines })) noteId.current = addNote({ title, lines, color, pinned }).id;
    // Colour and pin are saved by their own effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, lines]);
  useEffect(() => {
    if (noteId.current) updateNote(noteId.current, { color, pinned });
  }, [color, pinned]);
  // Leaving an empty note behind: don't keep it.
  useEffect(
    () => () => {
      if (noteId.current && isEmptyNote(latest.current)) deleteNote(noteId.current);
    },
    [],
  );

  // Focus a line after it's been added or changed.
  useEffect(() => {
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const el = inputs.current.get(p.id);
    if (!el) return;
    el.focus();
    const n = p.at === 'end' ? (lines.find((l) => l.id === p.id)?.text.length ?? 0) : 0;
    if (Platform.OS === 'web') el.setSelectionRange?.(n, n);
    else el.setSelection?.(n, n);
  }, [lines]);

  // A new note opens ready to type in the body, so an idea goes straight down
  // (its first line becomes its name). From the widget the app may still be
  // waking up when the screen appears, so make sure the keyboard comes up.
  useEffect(() => {
    if (initial || !quick) return;
    const wake = () => {
      if (focused.current) return;
      inputs.current.get(lines[0].id)?.focus();
    };
    const timer = setTimeout(wake, 350);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTimeout(wake, 100));
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
    // Only on opening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const focusLine = (lineId: string, at: 'end' | 'start' = 'end') => {
    pending.current = { id: lineId, at };
  };

  const patch = (lineId: string, p: Partial<NoteLine>) => setLines((ls) => ls.map((l) => (l.id === lineId ? { ...l, ...p } : l)));

  /** Enter on a checklist item: the next item, or (on an empty one) back to plain text. */
  const nextItem = (l: NoteLine, rest: string[] = ['']) => {
    if (!l.text.trim() && rest.every((r) => !r)) {
      patch(l.id, { kind: 'text', done: undefined });
      focusLine(l.id);
      return;
    }
    const added = rest.map((r) => newLine('check', r));
    setLines((ls) => {
      const i = ls.findIndex((x) => x.id === l.id);
      return [...ls.slice(0, i + 1), ...added, ...ls.slice(i + 1)];
    });
    focusLine(added[added.length - 1].id);
  };

  const change = (l: NoteLine, v: string) => {
    // A new line typed (or pasted) into a checklist item starts more items.
    if (l.kind === 'check' && v.includes('\n')) {
      const [first, ...rest] = v.split('\n');
      if (!l.text.trim() && !first.trim() && rest.every((r) => !r)) return nextItem(l, []);
      patch(l.id, { text: first });
      nextItem({ ...l, text: first }, rest);
      return;
    }
    patch(l.id, { text: v });
  };

  /** Backspace on an empty line: an item turns back into text; empty text joins the line above. */
  const backspace = (l: NoteLine) => {
    if (l.text) return;
    if (l.kind === 'check') {
      patch(l.id, { kind: 'text', done: undefined });
      return;
    }
    const i = lines.findIndex((x) => x.id === l.id);
    if (i <= 0) return;
    const prev = lines[i - 1];
    setLines((ls) => ls.filter((x) => x.id !== l.id));
    focusLine(prev.id);
  };

  /** The checklist button: turn the line you're on into items, or back into text. */
  const toggleChecklist = () => {
    const target = lines.find((l) => l.id === focused.current) ?? lines[lines.length - 1];
    if (target.kind === 'check') {
      patch(target.id, { kind: 'text', done: undefined });
      focusLine(target.id);
      return;
    }
    const parts = target.text.split('\n').filter((p, i, all) => p.trim() || all.length === 1);
    const items = parts.map((p) => newLine('check', p));
    setLines((ls) => ls.flatMap((l) => (l.id === target.id ? items : [l])));
    focusLine(items[items.length - 1].id);
  };

  /** Tapping below the last line: carry on writing there. */
  const writeBelow = () => {
    const last = lines[lines.length - 1];
    if (last.kind === 'check' && last.text.trim()) return nextItem(last);
    focusLine(last.id);
    setLines((ls) => [...ls]);
  };

  const close = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/reminders', params: { view: 'notes' } }));

  const more = () => {
    const open = openItems({ lines }).length;
    showDialog({
      title: noteLabel({ title, lines }) || t('Note'),
      actions: [
        ...(open ? [{ label: t('Add unticked items to today'), onPress: () => addOpenItemsToToday({ lines, color }) }] : []),
        ...(noteId.current
          ? [
              {
                label: t('Delete note'),
                destructive: true,
                onPress: () => {
                  const n = getState().notes.find((x) => x.id === noteId.current);
                  if (n) deleteNoteWithUndo(n, noteLabel(n));
                  noteId.current = null;
                  close();
                },
              },
            ]
          : []),
      ],
    });
  };

  const tint = color ? paint(color) : null;
  const align = { textAlign: Platform.OS === 'web' && isRTL() ? 'right' : 'left' } as const;
  const empty = lines.length === 1 && !lines[0].text && lines[0].kind === 'text';

  return (
    // The toolbar and ticks keep the keyboard up while you write.
    <KeepKeyboard.Provider value>
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {tint && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: hexAlpha(tint, dark ? 0.16 : 0.12) }]} />}
      <View style={[styles.bar, { paddingTop: top + 6 }]}>
        <Press onPress={close} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Notes')} style={styles.back}>
          <Icon name="chevron-back" size={24} color={c.accent} />
          <Text tone="accent" style={{ fontSize: 17 }}>
            {t('Notes')}
          </Text>
        </Press>
        <View style={styles.tools}>
          <IconButton icon="checkbox-outline" label={t('Checklist')} size={20} onPress={toggleChecklist} />
          <Press
            onPress={() => setPalette(!palette)}
            accessibilityRole="button"
            accessibilityLabel={t('Colour')}
            accessibilityState={{ expanded: palette }}
            style={[styles.round, { backgroundColor: c.surface, borderColor: c.border }]}>
            {tint ? <View style={[styles.dot, { backgroundColor: tint }]} /> : <Icon name="color-palette-outline" size={20} />}
          </Press>
          <IconButton icon={pinned ? 'pin' : 'pin-outline'} label={pinned ? t('Unpin') : t('Pin to top')} size={20} onPress={() => setPinned(!pinned)} />
          <IconButton icon="ellipsis-horizontal" label={t('More')} size={20} onPress={more} />
        </View>
      </View>

      {palette && (
        <View style={[styles.palette, { borderColor: c.border, backgroundColor: c.surface }]}>
          <ColorPicker colors={SWATCHES} value={color ?? ''} onChange={setColor}>
            <PremiumColorDots value={color} onChange={setColor} />
            <Press
              onPress={() => setColor(null)}
              accessibilityLabel={t('No colour')}
              accessibilityState={{ selected: !color }}
              style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, padding: 3, borderColor: !color ? c.text : 'transparent' }}>
              <View style={{ flex: 1, borderRadius: 20, borderWidth: 1.5, borderColor: c.border, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="ban-outline" size={18} color={c.textFaint} />
              </View>
            </Press>
          </ColorPicker>
        </View>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Scrolling puts the keyboard away (on iPhone it follows your finger down, like Notes). */}
        <ScrollView keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder={t('Title')}
            placeholderTextColor={c.textFaint}
            accessibilityLabel={t('Title')}
            onFocus={() => (focused.current = 'title')}
            submitBehavior="submit"
            returnKeyType="next"
            onSubmitEditing={() => {
              focusLine(lines[0].id, 'start');
              setLines((ls) => [...ls]);
            }}
            style={resolveFont([styles.title, align, { color: c.text }], fonts)}
          />
          {lines.map((l, i) => (
            <View key={l.id} style={styles.line}>
              {l.kind === 'check' && (
                <View style={{ paddingTop: 3 }}>
                  <Checkbox size={22} color={tint ?? undefined} ring={c.textFaint} checked={!!l.done} label={l.text} onToggle={() => patch(l.id, { done: !l.done })} />
                </View>
              )}
              <GrowInput
                inputRef={(el) => {
                  inputs.current.set(l.id, el as Input | null);
                }}
                value={l.text}
                onChangeText={(v) => change(l, v)}
                autoFocus={!initial && i === 0}
                onFocus={() => (focused.current = l.id)}
                onKeyPress={(e) => {
                  // Handled here, so the browser mustn't also delete a letter from the line above.
                  if (e.nativeEvent.key === 'Backspace' && !l.text) {
                    e.preventDefault();
                    backspace(l);
                  }
                }}
                submitBehavior={l.kind === 'check' ? 'submit' : 'newline'}
                onSubmitEditing={l.kind === 'check' ? () => nextItem(l) : undefined}
                placeholder={empty ? t('Start writing…') : l.kind === 'check' && !l.text ? t('List item') : undefined}
                placeholderTextColor={c.textFaint}
                accessibilityLabel={l.kind === 'check' ? t('List item') : t('Note')}
                style={[
                  styles.input,
                  align,
                  { color: l.done ? c.textFaint : c.text },
                  l.done && { textDecorationLine: 'line-through' },
                ]}
              />
            </View>
          ))}
          <Press haptic={false} onPress={writeBelow} accessibilityElementsHidden importantForAccessibility="no" style={{ minHeight: 240 }}>
            <View />
          </Press>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
    </KeepKeyboard.Provider>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingBottom: space.sm, width: '100%', maxWidth: 700, alignSelf: 'center' },
  back: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 6 },
  tools: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  round: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 20, height: 20, borderRadius: 10 },
  palette: { marginHorizontal: space.lg, marginBottom: space.sm, padding: space.md, borderRadius: 20, borderWidth: 1, maxWidth: 640, alignSelf: 'center', width: '100%' },
  page: { paddingHorizontal: space.xl - 4, paddingTop: space.sm, gap: 4, width: '100%', maxWidth: 680, alignSelf: 'center' },
  title: { fontSize: 26, fontWeight: '700', paddingVertical: 6, marginBottom: 4, outlineStyle: 'none' } as never,
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  input: { flex: 1, fontSize: 17, lineHeight: 24, paddingVertical: 4, paddingTop: 4, minHeight: 32, outlineStyle: 'none' } as never,
});
