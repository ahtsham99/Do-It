import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { Glyph, Icon, IconButton, Press, Screen, Segmented, Text, TextInput, showDialog, type IconName } from '@/components/ui';
import { DurationSheet, nativeDurationWheel } from '@/features/focus/DurationSheet';
import { HistorySheet, SettingsSheet, TagSheet, type FocusKind, type Target } from '@/features/focus/FocusSheets';
import { setFocusExpanded } from '@/features/focus/focusMode';
import { parseLength } from '@/features/focus/parseLength';
import { savedToast } from '@/features/focus/savedToast';
import { playSound, stopSound, type SoundId } from '@/features/focus/sounds';
import { TimerRing } from '@/features/focus/TimerRing';
import { formatClock, useTick } from '@/features/focus/useTick';
import { isDueToday } from '@/features/habits/logic';
import { isOpen, occurrencesOn } from '@/features/tasks/logic';
import { todayKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { recall, remember } from '@/lib/uiMemory';
import { updateSettings } from '@/store/actions/settings';
import { STOPWATCH_CAP_MIN, finishStopwatch, pauseTimer, remainingSec, resumeTimer, shownSec, startTimer, stopTimer } from '@/store/actions/timer';
import { useHabits, useSettings, useTasks } from '@/store/hooks';
import { getState, useStore } from '@/store/store';
import { SERIF, cardShadow, radius, space, useTheme } from '@/theme';
import { TourSpot } from '@/features/tour/TourSpot';
import { useQuick } from '@/features/tabbar/quick';
import { slowMotion } from '@/components/ui/SheetScreen';

const KINDS: { value: FocusKind; label: string }[] = [
  { value: 'pomo', label: 'Pomo' },
  { value: 'stopwatch', label: 'Stopwatch' },
  { value: 'timer', label: 'Timer' },
];

type Sheet = 'settings' | 'tag' | 'history' | null;

/**
 * Focus: one switch (Pomo · Stopwatch · Timer), one tag, one big clock and
 * three buttons. Everything else lives in the sheets behind those buttons.
 */
export default function FocusScreen() {
  const { c, fonts } = useTheme();
  const { width, height } = useWindowDimensions();
  const timer = useStore((s) => s.timer);
  const settings = useSettings();
  const tasks = useTasks();
  const habits = useHabits();
  const today = todayKey();
  const now = useTick(timer.status === 'running');

  const [kind, setKindState] = useState<FocusKind>(() => recall('focus.kind', 'pomo'));
  const setKind = (k: FocusKind) => (remember('focus.kind', k), setKindState(k));
  const [pomoMin, setPomoMin] = useState(settings.focusMinutes);
  const [timerMin, setTimerMinState] = useState(() => recall('focus.timerMin', settings.focusMinutes));
  const setTimerMin = (m: number) => (remember('focus.timerMin', m), setTimerMinState(m));
  const [rounds, setRoundsState] = useState(() => recall('focus.pomoRounds', 4));
  const setRounds = (n: number) => (remember('focus.pomoRounds', n), setRoundsState(n));
  const [target, setTarget] = useState<Target>({ kind: 'none', id: null, label: '' });
  const [custom, setCustom] = useState('');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [times, setTimes] = useState(slowMotion.times);

  const minutes = kind === 'pomo' ? pomoMin : timerMin;
  const setMinutes = kind === 'pomo' ? setPomoMin : setTimerMin;

  // Changing the length: iPhone gets the system timer wheel; web and Android type it.
  const [wheel, setWheel] = useState(false);
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState('');
  const openLength = () => {
    if (nativeDurationWheel) setWheel(true);
    else {
      setTyped('');
      setTyping(true);
    }
  };
  const applyTyped = () => {
    const m = parseLength(typed);
    if (m) setMinutes(m);
    setTyping(false);
  };

  // Opened from a reminder or habit: preselect it (once per link).
  // `at` marks each tap, so picking the same plan again later works too.
  const params = useLocalSearchParams<{ taskId?: string; habitId?: string; at?: string }>();
  const paramKey = params.taskId ? `t:${params.taskId}:${params.at ?? ''}` : params.habitId ? `h:${params.habitId}` : '';
  const [seenKey, setSeenKey] = useState('');
  if (paramKey && paramKey !== seenKey) {
    setSeenKey(paramKey);
    const task = params.taskId ? tasks.find((x) => x.id === params.taskId) : null;
    const habit = params.habitId ? habits.find((x) => x.id === params.habitId) : null;
    if (task) {
      // "Just five minutes" on a reminder you've been putting off.
      setTarget({ kind: 'task', id: task.id, label: task.title, icon: task.icon ?? undefined });
      setKind('timer');
      setTimerMin(5);
    } else if (habit) {
      setTarget({ kind: 'habit', id: habit.id, label: habit.name, icon: habit.icon });
    }
  }

  const options = useMemo<Target[]>(() => {
    const open = occurrencesOn(tasks, today)
      .filter(isOpen)
      .map((o) => ({ kind: 'task' as const, id: o.task.id, label: o.task.title, icon: o.task.icon ?? undefined }));
    const due = habits
      .filter((h) => isDueToday(h, today, settings.weekStartsOn))
      .map((h) => ({ kind: 'habit' as const, id: h.id, label: h.name, icon: h.icon }));
    const list: Target[] = [...open, ...due].slice(0, 20);
    if (target.id && !list.some((o) => o.id === target.id)) list.unshift(target);
    return list;
  }, [tasks, habits, today, settings.weekStartsOn, target]);

  const idle = timer.status === 'idle';
  const paused = timer.status === 'paused';
  // Hold the Focus tab → Pomo, Stopwatch or Timer (only while nothing is running).
  useQuick('focus', (k) => idle && (k === 'pomo' || k === 'stopwatch' || k === 'timer') && setKind(k));
  const isBreak = !idle && timer.mode === 'break';
  // While a session runs the switch shows what's running.
  const shownKind: FocusKind = idle ? kind : timer.countUp ? 'stopwatch' : (timer.rounds ?? 1) > 1 ? 'pomo' : kind === 'stopwatch' ? 'timer' : kind;
  const stopwatch = shownKind === 'stopwatch';

  const sec = idle ? (stopwatch ? 0 : minutes * 60) : shownSec(timer, now);
  const progress = idle
    ? stopwatch ? 0 : 1
    : timer.countUp
      ? ((timer.durationSec - remainingSec(timer, now)) % 3600) / 3600
      : timer.durationSec ? remainingSec(timer, now) / timer.durationSec : 0;

  const sound = settings.focusSound as SoundId;
  const chooseSound = (id: SoundId) => {
    updateSettings({ focusSound: id });
    playSound(id);
    // Just a preview unless a session is running.
    if (id !== 'off') setTimeout(() => getState().timer.status !== 'running' && stopSound(), 2500);
  };

  const start = () => {
    playSound(sound);
    const label = target.kind === 'none' ? custom.trim() : target.label;
    const link = { label, taskId: target.kind === 'task' ? target.id : null, habitId: target.kind === 'habit' ? target.id : null };
    if (kind === 'stopwatch') startTimer({ ...link, minutes: STOPWATCH_CAP_MIN, countUp: true });
    else if (kind === 'pomo') startTimer({ ...link, minutes: pomoMin, rounds, round: 1, roundMinutes: pomoMin });
    else startTimer({ ...link, minutes: timerMin });
    setFocusExpanded(true);
  };
  const pauseOrResume = () => {
    if (!paused) return (stopSound(), pauseTimer());
    if (!isBreak) playSound(sound);
    resumeTimer();
  };
  const stop = () => {
    if (timer.countUp) {
      stopSound();
      savedToast(finishStopwatch());
      return;
    }
    showDialog({
      title: isBreak ? t('End the break?') : t('End this session?'),
      message: isBreak ? t('You can start the next round from the Focus tab.') : t('The minutes you’ve already done still count.'),
      actions: [{ label: isBreak ? t('End break') : t('End session'), destructive: true, onPress: () => (stopSound(), stopTimer()) }],
    });
  };

  // As big as fits: leave room for the switch, tag, buttons and tab bar on short phones.
  const ring = Math.round(Math.max(180, Math.min(300, width - space.lg * 2 - 40, height - 430)));
  const clockText = formatClock(sec);
  const clockSize = Math.round(Math.min(72, (ring * 0.7) / (clockText.length * 0.62)));
  const status = idle ? '' : paused ? t('Paused') : isBreak ? t('Break') : t('Focusing');
  const roundOf = !idle && (timer.rounds ?? 1) > 1 ? t('Round {round} of {rounds}', { round: timer.round ?? 1, rounds: timer.rounds }) : idle && kind === 'pomo' && rounds > 1 ? t('{rounds} rounds', { rounds }) : '';
  const tagLabel = idle ? (target.kind !== 'none' ? target.label : custom.trim()) : timer.label;
  const canEditLength = idle && !stopwatch;

  return (
    <>
      <DurationSheet visible={wheel} minutes={minutes} onClose={() => setWheel(false)} onSet={setMinutes} />
      <SettingsSheet
        visible={sheet === 'settings'}
        kind={kind}
        minutes={minutes}
        onMinutes={setMinutes}
        rounds={rounds}
        onRounds={setRounds}
        onCustom={openLength}
        sound={sound}
        onSound={chooseSound}
        onClose={() => setSheet(null)}
      />
      <TagSheet visible={sheet === 'tag'} options={options} value={target} custom={custom} onPick={setTarget} onCustom={setCustom} onClose={() => setSheet(null)} />
      <HistorySheet visible={sheet === 'history'} onClose={() => setSheet(null)} />

      <Screen title={t('Focus')} contentStyle={{ flexGrow: 1 }}>
        <View style={styles.body}>
          <View style={{ alignItems: 'center', gap: space.md, alignSelf: 'stretch' }}>
            <View pointerEvents={idle ? 'auto' : 'none'} style={{ opacity: idle ? 1 : 0.5, width: '100%', maxWidth: 360 }}>
              <Segmented options={KINDS} value={shownKind} onChange={setKind} tone="accent" />
            </View>
            <Press
              disabled={!idle}
              onPress={() => setSheet('tag')}
              accessibilityRole="button"
              accessibilityLabel={tagLabel ? t('Working on {label}', { label: tagLabel }) : t('What will you work on?')}
              style={[styles.tag, { backgroundColor: tagLabel ? c.accent : c.surfaceAlt }]}>
              {target.icon && idle ? <Glyph value={target.icon} size={15} color={c.accentText} /> : <Icon name="pricetag" size={14} color={tagLabel ? c.accentText : c.textMuted} />}
              <Text variant="small" numberOfLines={1} color={tagLabel ? c.accentText : c.textMuted} style={{ fontWeight: '600', maxWidth: 220 }}>
                {tagLabel || t('Select tag')}
              </Text>
              {idle && <Icon name="chevron-down" size={14} color={tagLabel ? c.accentText : c.textMuted} />}
            </Press>
          </View>

          <Press
            haptic={false}
            disabled={!canEditLength && idle}
            onPress={idle ? openLength : () => setFocusExpanded(true)}
            accessibilityRole="button"
            accessibilityLabel={idle ? t('Tap to change the length') : t('Full screen')}>
            <TimerRing size={ring} stroke={14} progress={progress} color={isBreak ? c.warning : c.accent}>
              {status ? (
                <Text variant="label" tone="muted">
                  {status}
                </Text>
              ) : null}
              {typing ? (
                <TextInput
                  autoFocus
                  value={typed}
                  onChangeText={setTyped}
                  onSubmitEditing={applyTyped}
                  onBlur={applyTyped}
                  placeholder={t('e.g. 90 or 1:30')}
                  placeholderTextColor={c.textFaint}
                  keyboardType="numbers-and-punctuation"
                  returnKeyType="done"
                  accessibilityLabel={t('Type a length')}
                  // The hint is a whole line of words: at the size of the numbers it was cut off.
                  style={{ fontFamily: fonts.display, fontSize: typed ? 32 : Math.min(18, ring / 12), textAlign: 'center', color: c.text, width: Math.max(140, ring * 0.65), height: 54, borderBottomWidth: 2, borderBottomColor: c.accent, outlineStyle: 'none' } as object}
                />
              ) : (
                <Text accessibilityRole="timer" numberOfLines={1} style={{ fontFamily: SERIF, fontSize: clockSize, lineHeight: clockSize + 10, fontVariant: ['tabular-nums'] }}>
                  {clockText}
                </Text>
              )}
              {roundOf ? (
                <Text variant="small" tone="muted">
                  {roundOf}
                </Text>
              ) : null}
            </TimerRing>
          </Press>

          <View style={styles.controls}>
            {idle ? (
              <Small icon="options-outline" label={t('Settings')} onPress={() => setSheet('settings')} />
            ) : (
              <Small icon="expand-outline" label={t('Full screen')} onPress={() => setFocusExpanded(true)} />
            )}
            <TourSpot id="focus.start">
            <Press
              onPress={idle ? start : pauseOrResume}
              accessibilityRole="button"
              accessibilityLabel={idle ? t('Start focus') : paused ? t('Resume') : t('Pause')}
              style={[styles.play, { backgroundColor: isBreak ? c.warning : c.accent }, cardShadow(c)]}>
              <Icon name={idle || paused ? 'play' : 'pause'} size={34} color={c.accentText} />
            </Press>
            </TourSpot>
            {idle ? (
              <Small icon="time-outline" label={t('History')} onPress={() => setSheet('history')} />
            ) : (
              <Small icon="stop" label={timer.countUp ? t('Finish') : t('End')} onPress={stop} />
            )}
          </View>
        </View>
      </Screen>
      <Press
        onPress={() => setTimes((slowMotion.times = times === 1 ? 20 : 1))}
        accessibilityLabel="Slow motion"
        style={{ position: 'absolute', top: 62, start: 160, padding: 10, borderRadius: 10, backgroundColor: '#b00' }}>
        <Text color="#fff">{`${times}×`}</Text>
      </Press>
    </>
  );
}

function Small({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return <IconButton icon={icon} label={label} onPress={onPress} diameter={60} size={24} bg={c.surface} />;
}

const styles = StyleSheet.create({
  body: { flex: 1, justifyContent: 'space-between', alignItems: 'center', gap: space.lg, paddingTop: space.sm },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, height: 34, borderRadius: radius.pill },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  play: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
});
