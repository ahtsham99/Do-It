import { useSyncExternalStore } from 'react';
import { ActionSheetIOS, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '@/theme';

import { Press } from './Pressable';
import { Text } from './Text';
import { t } from '@/lib/i18n';

export interface DialogAction {
  label: string;
  destructive?: boolean;
  onPress: () => void;
}
interface DialogState {
  title: string;
  message?: string;
  actions: DialogAction[];
}

let current: DialogState | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/**
 * Bottom action sheet. Android and web draw their own. iPhone uses the
 * system action sheet instead: our sheet is a React Native <Modal>, which iOS
 * presents from the app's root screen. While a screen shown as a sheet is open
 * (Profile, a plan or countdown editor…), iOS refuses to present a second
 * thing from the root, so our sheet never appeared and the app looked frozen
 * (the profile picture bug). The system sheet always opens on top, and runs
 * the chosen action once it has closed, so the photo library can open next.
 */
export function showDialog(d: DialogState) {
  if (Platform.OS === 'ios') return showNativeSheet(d);
  current = d;
  emit();
}
function close() {
  current = null;
  emit();
}

function showNativeSheet(d: DialogState) {
  const labels = d.actions.map((a) => t(a.label));
  const destructive = d.actions.map((a, i) => (a.destructive ? i : -1)).filter((i) => i >= 0);
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: t(d.title),
      message: d.message ? t(d.message) : undefined,
      options: [...labels, t('Cancel')],
      cancelButtonIndex: labels.length,
      destructiveButtonIndex: destructive.length ? destructive : undefined,
    },
    (i) => {
      if (i >= 0 && i < d.actions.length) d.actions[i].onPress();
    },
  );
}

function choose(fn: () => void) {
  close();
  fn();
}

export function DialogHost() {
  const d = useSyncExternalStore(
    (f) => (subs.add(f), () => subs.delete(f)),
    () => current,
    () => current,
  );
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!d} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={[styles.backdrop, { backgroundColor: c.overlay }]} onPress={close}>
        <Pressable style={[styles.sheet, { backgroundColor: c.surface, paddingBottom: space.lg + insets.bottom }]}>
          {d && (
            <>
              <Text variant="heading" style={{ textAlign: 'center' }}>
                {t(d.title)}
              </Text>
              {d.message ? (
                <Text tone="muted" style={{ textAlign: 'center' }}>
                  {t(d.message)}
                </Text>
              ) : null}
              <View style={{ gap: space.sm, marginTop: space.sm }}>
                {d.actions.map((a) => (
                  <Press
                    key={a.label}
                    onPress={() => choose(a.onPress)}
                    style={[styles.btn, { backgroundColor: a.destructive ? c.dangerSoft : c.surfaceAlt }]}>
                    <Text variant="bodyStrong" color={a.destructive ? c.danger : c.text}>
                      {t(a.label)}
                    </Text>
                  </Press>
                ))}
                <Press onPress={close} style={styles.btn}>
                  <Text variant="bodyStrong" tone="muted">
                    {t('Cancel')}
                  </Text>
                </Press>
              </View>
            </>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    padding: space.lg,
    gap: space.sm,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  btn: { height: 48, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
