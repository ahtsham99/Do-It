import { useMemo, useState, type ReactNode } from 'react';
import { Animated, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip, Field, Glyph, Icon, Press, Text, glyphBox, useDragToClose, useEdgeSwipeBack, useKeyboardHeight } from '@/components/ui';
import { addDays, formatDay, formatDuration, formatTime, todayKey } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import { updateSettings } from '@/store/actions/settings';
import { STOPWATCH_CAP_MIN } from '@/store/actions/timer';
import { useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';
import { radius, space, useTheme } from '@/theme';

import { SOUNDS, soundsSupported, type SoundId } from './sounds';

export type FocusKind = 'pomo' | 'stopwatch' | 'timer';
export type Target = { kind: 'task' | 'habit' | 'none'; id: string | null; label: string; icon?: string };

const POMO_LENGTHS = [15, 25, 45, 50];
const TIMER_LENGTHS = [5, 10, 15, 30, 45, 60, 90];
const ROUNDS = [1, 2, 3, 4, 6];
const BREAKS = [5, 10, 15];

const fmt = (m: number) => (m >= 60 ? formatDuration(m) : t('{m} min', { m }));

/** A plain bottom sheet for the Focus page: title, close button, scrolling body. */
function FocusSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Drag the sheet down, or swipe in from the edge, to close it.
  const drag = useDragToClose(onClose);
  const swipe = useEdgeSwipeBack({ onBack: onClose });
  const { height } = useWindowDimensions();
  // The sheet runs on down behind the keyboard, like the reminder sheet, so its field stays in sight.
  const kb = useKeyboardHeight();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View {...swipe.panHandlers} style={{ flex: 1 }}>
        <Pressable style={[styles.backdrop, { backgroundColor: c.overlay }]} onPress={onClose} accessibilityLabel={t('Close')}>
          <Animated.View {...drag.panHandlers} style={[{ width: '100%' }, { transform: [{ translateY: drag.y }, swipe.transform] }]}>
            <Pressable style={[styles.sheet, { backgroundColor: c.surface, maxHeight: kb ? height - insets.top - 10 : height * 0.85, paddingBottom: space.lg + (kb || insets.bottom) }]}>
              <View style={styles.head}>
                <Press onPress={onClose} accessibilityRole="button" accessibilityLabel={t('Close')} hitSlop={8} style={[styles.close, { backgroundColor: c.surfaceAlt }]}>
                  <Icon name="close" size={20} />
                </Press>
                <Text variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>
                  {title}
                </Text>
                <View style={{ width: 36 }} />
              </View>
              <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{ gap: space.lg, paddingBottom: space.sm }}>
                {children}
              </ScrollView>
            </Pressable>
          </Animated.View>
        </Pressable>
      </View>
    </Modal>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <Text variant="label" tone="muted">
        {label}
      </Text>
      <View style={styles.chips}>{children}</View>
    </View>
  );
}

/** The sliders button: length, rounds and break for this kind of session, plus the background sound. */
export function SettingsSheet({
  kind,
  minutes,
  onMinutes,
  rounds,
  onRounds,
  onCustom,
  sound,
  onSound,
  onClose,
}: {
  kind: FocusKind;
  minutes: number;
  onMinutes: (m: number) => void;
  rounds: number;
  onRounds: (n: number) => void;
  onCustom: () => void;
  sound: SoundId;
  onSound: (s: SoundId) => void;
  onClose: () => void;
}) {
  const { c } = useTheme();
  const settings = useSettings();
  const lengths = kind === 'pomo' ? POMO_LENGTHS : TIMER_LENGTHS;
  const title = kind === 'pomo' ? t('Pomo') : kind === 'timer' ? t('Timer') : t('Stopwatch');
  return (
    <FocusSheet title={title} onClose={onClose}>
      {kind === 'stopwatch' ? (
        <Text tone="muted">{t('Counts up until you press stop, then saves the time. It stops on its own after {length}.', { length: formatDuration(STOPWATCH_CAP_MIN) })}</Text>
      ) : (
        <Group label={kind === 'pomo' ? t('Focus') : t('Length')}>
          {lengths.map((m) => (
            <Chip key={m} label={m >= 60 ? formatDuration(m) : `${m}m`} selected={minutes === m} onPress={() => onMinutes(m)} />
          ))}
          <Chip label={lengths.includes(minutes) ? t('Other…') : fmt(minutes)} selected={!lengths.includes(minutes)} icon="create-outline" onPress={onCustom} />
        </Group>
      )}
      {kind === 'pomo' && (
        <>
          <Group label={t('Rounds')}>
            {ROUNDS.map((n) => (
              <Chip key={n} label={n === 1 ? t('Once') : `${n}×`} selected={rounds === n} onPress={() => onRounds(n)} />
            ))}
          </Group>
          <Group label={t('Break')}>
            {BREAKS.map((m) => (
              <Chip key={m} label={`${m}m`} selected={settings.breakMinutes === m} onPress={() => updateSettings({ breakMinutes: m })} />
            ))}
          </Group>
          <Text variant="small" tone="muted">
            {rounds > 1
              ? t('{rounds} × {length} with {breakMinutes}-min breaks', { rounds, length: fmt(minutes), breakMinutes: settings.breakMinutes }) +
                t(' · {total} total', { total: fmt(rounds * minutes + (rounds - 1) * settings.breakMinutes) })
              : t('{length} of focus', { length: fmt(minutes) })}
          </Text>
          {minutes !== settings.focusMinutes && (
            <Press onPress={() => updateSettings({ focusMinutes: minutes })} style={{ alignSelf: 'flex-start' }}>
              <Text variant="small" tone="accent" style={{ fontWeight: '600' }}>
                {t('Make {m} minutes my default', { m: minutes })}
              </Text>
            </Press>
          )}
        </>
      )}
      {soundsSupported && (
        <View style={{ gap: space.sm }}>
          <Text variant="label" tone="muted">
            {t('Sound')}
          </Text>
          <View style={styles.sounds}>
            {SOUNDS.map((x) => {
              const on = sound === x.id;
              return (
                <Press
                  key={x.id}
                  onPress={() => onSound(x.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  style={styles.sound}>
                  <View style={[styles.soundDot, { backgroundColor: on ? c.accent : c.surfaceAlt }]}>
                    <Text style={{ fontSize: 22 }}>{x.icon}</Text>
                  </View>
                  <Text variant="small" color={on ? c.accentInk : c.textMuted} style={{ fontWeight: '600' }}>
                    {t(x.label)}
                  </Text>
                </Press>
              );
            })}
          </View>
        </View>
      )}
    </FocusSheet>
  );
}

/** The tag chip: pick one of today's open tasks or due habits, or type anything. */
export function TagSheet({ options, value, custom, onPick, onCustom, onClose }: { options: Target[]; value: Target; custom: string; onPick: (t: Target) => void; onCustom: (s: string) => void; onClose: () => void }) {
  const { c } = useTheme();
  const [typed, setTyped] = useState(custom);
  const none: Target = { kind: 'none', id: null, label: '' };
  const pick = (o: Target) => {
    onPick(o);
    onClose();
  };
  return (
    <FocusSheet title={t('What will you work on?')} onClose={onClose}>
      <Field
        placeholder={options.length ? t('Or type something else (optional)') : t('Type it here (optional)')}
        value={typed}
        onChangeText={setTyped}
        returnKeyType="done"
        onSubmitEditing={() => (onPick(none), onCustom(typed.trim()), onClose())}
      />
      {options.length > 0 && (
        <View style={[styles.list, { borderColor: c.border }]}>
          {options.map((o, i) => {
            const sel = value.id === o.id && value.kind === o.kind;
            return (
              <Press
                key={`${o.kind}:${o.id}`}
                onPress={() => pick(sel ? none : o)}
                accessibilityState={{ selected: sel }}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }, sel && { backgroundColor: c.accentSoft }]}>
                <View style={{ width: glyphBox(18), alignItems: 'center' }}>
                  {o.icon ? <Glyph value={o.icon} size={18} /> : <Icon name={o.kind === 'habit' ? 'repeat' : 'ellipse-outline'} size={18} color={c.textMuted} />}
                </View>
                <Text numberOfLines={1} style={{ flex: 1, fontWeight: sel ? '600' : '400' }}>
                  {o.label}
                </Text>
                <Text variant="small" tone="faint">
                  {o.kind === 'habit' ? t('Habit') : t('Task')}
                </Text>
                {sel && <Icon name="checkmark" size={18} color={c.accentInk} />}
              </Press>
            );
          })}
        </View>
      )}
      {value.kind === 'habit' && (
        <Text variant="small" tone="muted">
          {t('Finishing the session ticks this habit for today.')}
        </Text>
      )}
      {(value.kind !== 'none' || custom) && (
        <Press onPress={() => (onPick(none), onCustom(''), onClose())} style={{ alignSelf: 'flex-start' }}>
          <Text variant="small" tone="accent" style={{ fontWeight: '600' }}>
            {t('Clear')}
          </Text>
        </Press>
      )}
    </FocusSheet>
  );
}

/** The clock button: today's and this week's totals, then recent sessions. */
export function HistorySheet({ onClose }: { onClose: () => void }) {
  const { c } = useTheme();
  const sessions = useStore((s) => s.sessions);
  const use24h = useSettings().use24h;
  const today = todayKey();
  const { todayMin, todayCount, weekMin, recent } = useMemo(() => {
    const focus = sessions.filter((x) => x.mode === 'focus' && !x.deletedAt);
    const todays = focus.filter((x) => x.day === today);
    const weekStart = addDays(today, -6);
    return {
      todayMin: todays.reduce((n, x) => n + x.minutes, 0),
      todayCount: todays.filter((x) => x.completed).length,
      weekMin: focus.filter((x) => x.day >= weekStart).reduce((n, x) => n + x.minutes, 0),
      recent: [...focus].sort((a, b) => b.createdAt - a.createdAt).slice(0, 40),
    };
  }, [sessions, today]);

  const tile = (big: string, small: string) => (
    <View style={[styles.tile, { backgroundColor: c.accent }]}>
      <Text variant="heading" color={c.accentText}>
        {big}
      </Text>
      <Text variant="small" color={c.accentText} style={{ opacity: 0.85 }}>
        {small}
      </Text>
    </View>
  );

  return (
    <FocusSheet title={t('History')} onClose={onClose}>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {tile(fmt(todayMin), tn(todayCount, 'Today · {n} session', 'Today · {n} sessions'))}
        {tile(fmt(weekMin), t('Last 7 days'))}
      </View>
      {recent.length === 0 ? (
        <Text tone="muted" style={{ textAlign: 'center', paddingVertical: space.lg }}>
          {t('No sessions yet. Your finished sessions show up here.')}
        </Text>
      ) : (
        <View style={[styles.list, { borderColor: c.border }]}>
          {recent.map((s, i) => {
            const d = new Date(s.createdAt);
            const hhmm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            return (
              <View key={s.id} style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border }]}>
                <Icon name={s.completed ? 'checkmark-circle' : 'remove-circle-outline'} size={18} color={s.completed ? c.accentInk : c.textFaint} />
                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '500' }}>
                    {s.label || t('Focus')}
                  </Text>
                  <Text variant="small" tone="faint">
                    {formatDay(s.day)} · {formatTime(hhmm, use24h)}
                    {s.completed ? '' : t(' · ended early')}
                  </Text>
                </View>
                <Text variant="bodyStrong">{fmt(s.minutes)}</Text>
              </View>
            );
          })}
        </View>
      )}
    </FocusSheet>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: space.lg, gap: space.md, width: '100%', maxWidth: 640, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center' },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  sounds: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  sound: { width: '33.33%', alignItems: 'center', gap: 6 },
  soundDot: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  list: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingVertical: 10, minHeight: 48 },
  tile: { flex: 1, borderRadius: radius.lg, padding: space.md, gap: 2 },
});
