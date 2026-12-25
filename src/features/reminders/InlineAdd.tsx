import { forwardRef, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { Icon, Press, Text, type IconName } from '@/components/ui';
import { addReminder } from '@/store/actions/reminders';
import { useSettings } from '@/store/hooks';
import { font, radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

import { parseReminder, whenLabel } from './logic';

export interface InlineAddHandle {
  focus: () => void;
}

/**
 * Add straight into the list: type, press Enter, type the next one. Days and
 * times in the text ("tomorrow 6pm", "mañana 18:00") become the alert, shown
 * underneath so you can see what was understood. Details opens the full form.
 */
export const InlineAdd = forwardRef<InlineAddHandle, { listId: string; shopping: boolean; onDetails: (title: string) => void }>(function InlineAdd(
  { listId, shopping, onDetails },
  ref,
) {
  const { c, fonts } = useTheme();
  const { use24h } = useSettings();
  const [text, setText] = useState('');
  const [flagged, setFlagged] = useState(false);
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }));

  // Shopping items are just names ("Eggs 6" isn't 6 o'clock).
  const parsed = useMemo(() => (shopping || !text.trim() ? null : parseReminder(text)), [text, shopping]);

  const submit = () => {
    const raw = text.trim();
    if (!raw) return;
    addReminder({ title: parsed?.remindAt ? parsed.title : raw, listId, remindAt: parsed?.remindAt ?? null, flagged });
    setText('');
    setFlagged(false);
    input.current?.focus();
  };

  const pill = (label: string, icon: IconName, on: boolean, onPress: () => void, a11y?: string) => (
    <Press onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={a11y ?? label} accessibilityState={{ selected: on }} style={[styles.pill, { backgroundColor: on ? c.accent : c.surfaceAlt }]}>
      <Icon name={icon} size={13} color={on ? c.accentText : c.text} />
      <Text variant="small" color={on ? c.accentText : c.text} style={{ fontWeight: '600', fontSize: 12 }}>
        {label}
      </Text>
    </Press>
  );

  return (
    <View style={[styles.box, { backgroundColor: c.surface, borderColor: focused ? c.accent : c.border, borderWidth: focused ? 1.5 : StyleSheet.hairlineWidth }]}>
      <View style={styles.row}>
        <Icon name="add" size={22} color={focused ? c.accentInk : c.textFaint} />
        <TextInput
          ref={input}
          value={text}
          onChangeText={setText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={shopping ? t('Add an item') : t('Add a reminder')}
          placeholderTextColor={c.textFaint}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={submit}
          accessibilityLabel={shopping ? t('Add an item') : t('Add a reminder')}
          style={[font.body, styles.input, { color: c.text, fontFamily: fonts.text(400) } as object]}
        />
      </View>
      {text.trim().length > 0 && (
        <View style={styles.pills}>
          {parsed?.remindAt ? pill(whenLabel(parsed.remindAt, use24h), 'notifications', true, () => (onDetails(text), setText('')), t('Alert: {when}', { when: whenLabel(parsed.remindAt, use24h) })) : null}
          {!shopping && pill(t('Flag'), flagged ? 'flag' : 'flag-outline', flagged, () => setFlagged(!flagged))}
          {pill(t('Details'), 'information-circle-outline', false, () => {
            onDetails(text);
            setText('');
          })}
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  box: { borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 46 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10, outlineStyle: 'none' } as never,
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 10, paddingStart: 30 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: radius.pill },
});
