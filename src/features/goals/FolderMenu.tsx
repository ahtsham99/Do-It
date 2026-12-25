import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, Icon, Press, Text, TextInput, useKeyboardHeight } from '@/components/ui';
import { useTopInset } from '@/hooks/useTopInset';
import { MAIN_GOAL_FOLDER, type GoalFolder } from '@/store/types';
import { font, radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/** "All goals", or one folder's id. */
export const ALL_FOLDERS = 'all';

/**
 * A folder's name as shown. The main one is saved as "Goals", which would repeat
 * the page's title, so it shows as "General" unless renamed (like the main list
 * in Reminders).
 */
export const folderName = (f: GoalFolder | undefined) => (!f ? '' : f.id === MAIN_GOAL_FOLDER ? (f.name === 'Goals' ? t('General') : t(f.name)) : f.name);

/** Drop-down under the Goals title: All, each folder, and New folder. */
export function FolderMenu({
  visible,
  folders,
  current,
  counts,
  onPick,
  onNew,
  onClose,
}: {
  visible: boolean;
  folders: GoalFolder[];
  current: string;
  counts: Record<string, number>;
  onPick: (id: string) => void;
  onNew: () => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const top = useTopInset();
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const row = (id: string, label: string, n: number) => {
    const on = id === current;
    return (
      <Press key={id} onPress={() => (onPick(id), onClose())} accessibilityRole="menuitem" accessibilityState={{ selected: on }} style={styles.row}>
        <View style={styles.check}>{on && <Icon name="checkmark" size={18} color={c.text} />}</View>
        <Text numberOfLines={1} style={{ flex: 1, fontSize: 16, fontWeight: on ? '600' : '400' }}>
          {label}
        </Text>
        {n > 0 && (
          <Text variant="small" tone="faint">
            {n}
          </Text>
        )}
      </Press>
    );
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Close')} />
      <View style={[styles.menu, { top: top + 58, backgroundColor: c.surface, borderColor: c.border, boxShadow: `0px 12px 32px ${c.shadow}` }]}>
        <ScrollView style={{ maxHeight: 420 }} bounces={false}>
          {row(ALL_FOLDERS, t('All'), total)}
          {folders.map((f) => row(f.id, folderName(f), counts[f.id] ?? 0))}
        </ScrollView>
        <View style={[styles.divider, { backgroundColor: c.border }]} />
        <Press
          onPress={() => {
            onClose();
            // iOS can't open a new modal while this one is still fading out (the app would look frozen).
            setTimeout(onNew, Platform.OS === 'ios' ? 450 : 0);
          }}
          accessibilityRole="menuitem"
          style={styles.row}>
          <View style={styles.check}>
            <Icon name="add" size={18} color={c.accentInk} />
          </View>
          <Text color={c.accentInk} style={{ fontSize: 16, fontWeight: '600' }}>
            {t('New folder')}
          </Text>
        </Press>
      </View>
    </Modal>
  );
}

/** Small sheet to type a folder name (new or rename). Mount it when needed, so it starts from `initial`. */
export function FolderNamePrompt({ visible, title, initial, onSave, onClose }: { visible: boolean; title: string; initial: string; onSave: (name: string) => void; onClose: () => void }) {
  const { c, fonts } = useTheme();
  const [name, setName] = useState(initial);
  const kb = useKeyboardHeight();
  const save = () => {
    if (!name.trim()) return;
    onSave(name.trim());
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* In the middle of what the keyboard leaves free, so Save stays in sight on a small phone too. */}
      <Pressable style={[styles.center, { backgroundColor: c.overlay, paddingBottom: space.xl + kb }]} onPress={onClose}>
        <Pressable style={[styles.prompt, { backgroundColor: c.surface }]}>
          <Text variant="heading" style={{ textAlign: 'center' }}>
            {title}
          </Text>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            onSubmitEditing={save}
            returnKeyType="done"
            maxLength={40}
            placeholder={t('e.g. 2027 or Gym')}
            placeholderTextColor={c.textFaint}
            style={[font.body, styles.input, { color: c.text, borderColor: c.border, backgroundColor: c.surfaceAlt, fontFamily: fonts.text(500), outlineStyle: 'none' } as object]}
          />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button kind="secondary" label={t('Cancel')} onPress={onClose} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t('Save')} disabled={!name.trim()} onPress={save} />
            </View>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  menu: { position: 'absolute', start: space.lg, minWidth: 210, maxWidth: 300, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: space.md, height: 46 },
  check: { width: 22, alignItems: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  center: { flex: 1, justifyContent: 'center', padding: space.xl },
  prompt: { borderRadius: radius.xl, padding: space.xl, gap: space.md, width: '100%', maxWidth: 420, alignSelf: 'center' },
  input: { height: 48, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md },
});
