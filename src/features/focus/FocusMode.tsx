import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, RadialGradient, Stop } from 'react-native-svg';

import { Icon, Press, Text, showDialog, type IconName } from '@/components/ui';
import { savedToast } from './savedToast';
import { addMinutes, finishStopwatch, pauseTimer, remainingSec, resumeTimer, shownSec, stopTimer } from '@/store/actions/timer';
import { getState, useStore } from '@/store/store';
import { SERIF, hexAlpha } from '@/theme';
import { darkFor, type NightBackground } from '@/theme/colors';

import { setFocusExpanded, useFocusExpanded } from './focusMode';
import { playSound, stopSound, type SoundId } from './sounds';
import { formatClock, useTick } from './useTick';
import { t } from '@/lib/i18n';

const INK = '#F2EFE8';
const DIM = 'rgba(242,239,232,0.62)';
const FAINT = 'rgba(242,239,232,0.5)';

/** True while the full-screen focus page covers the app. */
export function useFocusModeOpen() {
  const expanded = useFocusExpanded();
  const status = useStore((s) => s.timer.status);
  return expanded && status !== 'idle';
}

/**
 * Full-screen focus: a calm dark page with the clock, the task and the ring.
 * Tap anywhere to show the controls. Hides itself when the session ends so the
 * "Session complete" message can show.
 */
export function FocusMode() {
  return useFocusModeOpen() ? <FocusModeView /> : null;
}

function FocusModeView() {
  // Always dark, in the bright night shade of whatever colour the app is using.
  const nightColor = useStore((s) => s.settings.nightColor);
  const custom = useStore((s) => s.settings.customColor);
  const nightBg = useStore((s) => s.settings.nightBackground);
  const night = useMemo(() => darkFor(nightColor, custom, nightBg as NightBackground), [nightColor, custom, nightBg]);
  const BG = night.bg;
  const timer = useStore((s) => s.timer);
  const now = useTick(timer.status === 'running');
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [controls, setControls] = useState(true);
  const [touchedAt, setTouchedAt] = useState(() => Date.now());

  // Controls fade away after a few quiet seconds while running.
  useEffect(() => {
    if (!controls || timer.status !== 'running') return;
    const id = setTimeout(() => setControls(false), 4000);
    return () => clearTimeout(id);
  }, [controls, touchedAt, timer.status]);

  const left = remainingSec(timer, now);
  const stopwatch = !!timer.countUp;
  // A stopwatch's ring fills once an hour; a timer's empties as time runs out.
  const progress = stopwatch ? ((timer.durationSec - left) % 3600) / 3600 : timer.durationSec ? left / timer.durationSec : 0;
  const isBreak = timer.mode === 'break';
  const paused = timer.status === 'paused';
  const rounds = timer.rounds ?? 1;
  const ringColor = isBreak ? night.warning : night.accent;
  const round = timer.round ?? 1;
  const size = Math.round(Math.min(320, width - 64, height * 0.42));
  const clock = formatClock(shownSec(timer, now));
  const clockSize = Math.round(Math.min(84, (size * 0.72) / (clock.length * 0.62)));
  const state = paused ? t('Paused') : isBreak ? t('Break · breathe') : t('Focusing');
  const roundText = rounds > 1 ? t('Round {round} of {rounds}', { round: timer.round ?? 1, rounds }) : '';

  const poke = () => {
    setTouchedAt(Date.now());
    setControls(true);
  };
  const toggle = () => (controls && !paused ? setControls(false) : poke());
  const pause = () => {
    poke();
    if (paused) {
      if (!isBreak) playSound(getState().settings.focusSound as SoundId);
      resumeTimer();
    } else {
      stopSound();
      pauseTimer();
    }
  };
  const end = () =>
    stopwatch
      ? (stopSound(), savedToast(finishStopwatch()))
      : showDialog({
      title: isBreak ? t('End the break?') : t('End this session?'),
      message: isBreak ? t('You can start the next round from the Focus tab.') : t('The minutes you’ve already done still count.'),
      actions: [{ label: isBreak ? t('End break') : t('End session'), destructive: true, onPress: () => (stopSound(), stopTimer()) }],
    });

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: BG }]}>
      <StatusBar style="light" />
      <Press haptic={false} onPress={toggle} accessibilityLabel={controls ? t('Hide controls') : t('Show controls')} style={[styles.fill, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
        <View style={[styles.top, { opacity: controls ? 1 : 0 }]} pointerEvents={controls ? 'auto' : 'none'}>
          <Press onPress={() => setFocusExpanded(false)} accessibilityLabel={t('Minimise')} hitSlop={12} style={styles.close}>
            <Icon name="chevron-down" size={26} color={DIM} />
          </Press>
        </View>

        <View style={styles.center}>
          <Text style={{ color: DIM, fontSize: 15, fontWeight: '500' }}>{state}</Text>
          <GlowRing size={size} color={ringColor} progress={progress}>
            <Text accessibilityRole="timer" numberOfLines={1} style={{ color: INK, fontFamily: SERIF, fontSize: clockSize, lineHeight: clockSize + 10, fontVariant: ['tabular-nums'] }}>
              {clock}
            </Text>
            {roundText ? <Text style={{ color: DIM, fontSize: 15, marginTop: 4 }}>{roundText}</Text> : null}
          </GlowRing>
          <Text numberOfLines={2} style={{ color: INK, fontFamily: SERIF, fontStyle: 'italic', fontSize: 26, lineHeight: 32, textAlign: 'center', maxWidth: size + 20, paddingHorizontal: 8, opacity: timer.label ? 0.95 : 0.8 }}>
            {timer.label || (isBreak ? t('Stand up, stretch, drink water') : t('One thing at a time'))}
          </Text>
          {rounds > 1 ? (
            <View style={styles.pips} accessibilityLabel={roundText}>
              {Array.from({ length: rounds }, (_, i) => (
                <View key={i} style={[styles.pip, { backgroundColor: i < round ? hexAlpha(ringColor, i === round - 1 ? 0.75 : 0.45) : 'rgba(242,239,232,0.12)' }]} />
              ))}
            </View>
          ) : null}
        </View>

        <View style={[styles.controls, { opacity: controls ? 1 : 0 }]} pointerEvents={controls ? 'box-none' : 'none'}>
          {controls ? (
            <>
              {stopwatch ? <View style={{ width: 84 }} /> : <Round icon="add" label={t('+5 min')} onPress={() => (poke(), addMinutes(5))} />}
              <Round icon={paused ? 'play' : 'pause'} label={paused ? t('Resume') : t('Pause')} onPress={pause} big color={ringColor} />
              <Round icon="stop" label={stopwatch ? t('Finish') : t('End')} onPress={end} />
            </>
          ) : null}
        </View>
        <Text style={{ color: FAINT, fontSize: 12, textAlign: 'center', opacity: controls ? 0 : 1 }}>{t('Tap for controls')}</Text>
      </Press>
    </View>
  );
}

/**
 * How far the glow spreads from the arc (in points), and how many layers
 * build it. Many thin, faint layers stacked together read as one smooth
 * light, with no visible bands.
 */
const GLOW_REACH = 34;
const GLOW_LAYERS = 26;
const GLOW_PEAK = 0.42;

/**
 * Widths and opacities for the stacked glow strokes. The layers are nested
 * (each wider than the last) so the light they add up to at a distance d
 * from the arc follows a soft Gaussian falloff: peak * exp(-(d / sigma)^2).
 */
function glowLayers(stroke: number) {
  const sigma = GLOW_REACH / 2.4;
  const target = (d: number) => GLOW_PEAK * Math.exp(-((d / sigma) ** 2));
  const layers: { width: number; opacity: number }[] = [];
  // Widest first, so every narrower layer paints on top of the wider ones.
  for (let i = GLOW_LAYERS; i >= 1; i--) {
    const half = stroke / 2 + (GLOW_REACH * i) / GLOW_LAYERS;
    const outer = stroke / 2 + (GLOW_REACH * (i + 1)) / GLOW_LAYERS;
    // Light already reached at this band from the wider layers, and the light we want.
    const have = i === GLOW_LAYERS ? 0 : target(outer - stroke / 2);
    const want = target(half - stroke / 2 - GLOW_REACH / GLOW_LAYERS / 2);
    const opacity = have >= 1 ? 0 : Math.max(0, (want - have) / (1 - have));
    layers.push({ width: half * 2, opacity });
  }
  return layers;
}

/** The ring, with a soft, even glow of the theme colour around the arc. */
function GlowRing({ size, color, progress, children }: { size: number; color: string; progress: number; children: ReactNode }) {
  const pad = GLOW_REACH + 12;
  const full = size + pad * 2;
  const mid = full / 2;
  const stroke = 6;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = Math.min(1, Math.max(0, progress));
  const layers = useMemo(() => glowLayers(stroke), []);
  const halo = useMemo(() => haloStops(r / mid), [r, mid]);
  const arc = { cx: mid, cy: mid, r, fill: 'none', strokeLinecap: 'round' as const, strokeDasharray: `${circ} ${circ}`, strokeDashoffset: circ * (1 - p), transform: `rotate(-90 ${mid} ${mid})` };
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={full} height={full} style={{ position: 'absolute', left: -pad, top: -pad }}>
        <Defs>
          {/* a faint wash of light inside the ring, eased so it has no edge */}
          <RadialGradient id="halo" cx="50%" cy="50%" r="50%">
            {halo.map(([o, a]) => (
              <Stop key={o} offset={o} stopColor={color} stopOpacity={a} />
            ))}
          </RadialGradient>
        </Defs>
        <Circle cx={mid} cy={mid} r={mid} fill="url(#halo)" />
        {/* the track */}
        <Circle cx={mid} cy={mid} r={r} stroke="rgba(242,239,232,0.06)" strokeWidth={stroke} fill="none" />
        {/* the glow: many faint, nested copies of the arc, widest first */}
        {layers.map((l) => (
          <Circle key={l.width} {...arc} stroke={color} strokeOpacity={l.opacity} strokeWidth={l.width} />
        ))}
        <Circle {...arc} stroke={color} strokeOpacity={0.95} strokeWidth={stroke} />
      </Svg>
      {children}
    </View>
  );
}

/** Radial halo stops: nothing in the middle, rising smoothly to a soft peak at the ring, then gone. */
function haloStops(ringAt: number): [number, number][] {
  const out: [number, number][] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const o = 0.3 + (0.7 * i) / steps;
    const x = (o - ringAt) / 0.14;
    out.push([Number(o.toFixed(3)), i === steps ? 0 : Number((0.07 * Math.exp(-x * x)).toFixed(4))]);
  }
  return out;
}

function Round({ icon, label, onPress, big, color }: { icon: IconName; label: string; onPress: () => void; big?: boolean; color?: string }) {
  const d = big ? 84 : 62;
  return (
    <View style={{ alignItems: 'center', gap: 8, width: 84 }}>
      <Press
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={{
          width: d,
          height: d,
          borderRadius: d / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: big && color ? hexAlpha(color, 0.55) : 'rgba(242,239,232,0.09)',
          boxShadow: big && color ? `0px 0px 28px ${hexAlpha(color, 0.45)}` : undefined,
        }}>
        <Icon name={icon} size={big ? 32 : 22} color={big ? '#FFFFFF' : INK} />
      </Press>
      <Text style={{ color: DIM, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, paddingHorizontal: 24 },
  top: { flexDirection: 'row', justifyContent: 'flex-start', height: 44 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
  pips: { flexDirection: 'row', gap: 8, marginTop: -4 },
  pip: { width: 28, height: 6, borderRadius: 3 },
  controls: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 18, height: 112 },
});
