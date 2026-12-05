import { useSyncExternalStore } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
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

/** Bottom action sheet that looks the same on iOS, Android and web. */
export function showDialog(d: DialogState) {
  current = d;
  emit();
}
function close() {
  current = null;
  emit();
}

/**
 * iOS can't show a new screen (photo library, share sheet, file picker) while
 * this sheet is still fading out: the new one never appears and an invisible
 * layer blocks every tap, so the app looks frozen. On iOS the chosen action
 * runs once the sheet has fully closed.
 */
let pending: (() => void) | null = null;
let fallback: ReturnType<typeof setTimeout> | null = null;
function runPending() {
  if (fallback) clearTimeout(fallback);
  fallback = null;
  const fn = pending;
  pending = null;
  fn?.();
}
function choose(fn: () => void) {
  close();
  if (Platform.OS !== 'ios') return fn();
  pending = fn;
  // In case onDismiss never arrives, don't lose the tap.
  fallback = setTimeout(runPending, 800);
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
    <Modal visible={!!d} transparent animationType="fade" onRequestClose={close} onDismiss={runPending}>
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
