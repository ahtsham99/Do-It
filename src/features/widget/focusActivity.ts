import { pick } from '@/features/nudges/messages';
import { formatClock } from '@/features/focus/useTick';
import { t } from '@/lib/i18n';
import { elapsedSec, remainingSec } from '@/store/actions/timer';
import type { AppState } from '@/store/types';
import { colorFor } from '@/theme/colors';

import { mix } from './theme';

/*
 * The focus timer on the Lock Screen and in the Dynamic Island (a Live
 * Activity), like the iPhone's own Clock timer. Plain data, every string
 * translated here, because the card runs in the widget extension. iOS draws
 * the running clock itself (a timer text), so it keeps counting every second
 * with the screen off and the app closed.
 */

export interface FocusActivityProps {
  /** Which clock: a focus timer (Pomo or Timer), a break, or the stopwatch. */
  kind: 'focus' | 'break' | 'stopwatch';
  status: 'running' | 'paused';
  /** "FOCUSING", "BREAK", "STOPWATCH" or "PAUSED". */
  title: string;
  /** The session's tag, or "Focus" when it has none. */
  label: string;
  /** "Round 2 of 4", or '' for a single session. */
  round: string;
  /**
   * The clock's span (epoch ms): a timer counts down from `to`, a stopwatch
   * counts up from `from`. A resumed session has both moved, so the clock and
   * the bar still show the true time left or done.
   */
  from: number;
  to: number;
  /** The clock as text, for a paused session ("12:34"). */
  shown: string;
  /** How full the bar is when paused (time left on a timer). */
  progress: number;
  /** What the card says once a timer reaches zero before the app is opened. */
  doneTitle: string;
  doneLine: string;
  /** Card shading (top left → bottom right): nearly black, tinted with the app colour. */
  bg: [string, string, string];
  /** The clock, bar and icon colour. */
  ring: string;
  /** SF Symbol for the kind of clock. */
  icon: string;
}

/** A break's colour, the same warm yellow as the break ring in the app. */
const BREAK_RING = '#F2C14E';

/** The Focus card for the running or paused timer, or null when none is going. */
export function focusActivityProps(state: AppState, now = Date.now()): FocusActivityProps | null {
  const { timer, settings } = state;
  if (timer.status === 'idle') return null;
  if (timer.status === 'running' && !timer.endsAt) return null;
  const kind = timer.countUp ? 'stopwatch' : timer.mode === 'break' ? 'break' : 'focus';
  const paused = timer.status === 'paused';
  const left = remainingSec(timer, now);
  // The span the clock runs over: the end, less the whole length.
  const to = paused ? now + left * 1000 : timer.endsAt!;
  const from = to - timer.durationSec * 1000;
  const c = colorFor(settings.nightColor, settings.customColor);
  const rounds = timer.rounds ?? 1;
  const title = paused ? t('Paused') : kind === 'break' ? t('Break') : kind === 'stopwatch' ? t('Stopwatch') : t('Focusing');
  return {
    kind,
    status: paused ? 'paused' : 'running',
    title: title.toLocaleUpperCase(),
    label: (timer.label || t('Focus')).slice(0, 40),
    round: rounds > 1 && kind !== 'stopwatch' ? t('Round {round} of {rounds}', { round: timer.round ?? 1, rounds }) : '',
    from,
    to,
    shown: formatClock(kind === 'stopwatch' ? elapsedSec(timer, now) : left),
    progress: timer.durationSec ? Math.min(1, Math.max(0, left / timer.durationSec)) : 0,
    doneTitle: kind === 'break' ? t('Break’s over') : t('Session complete'),
    doneLine: kind === 'break' ? pick('breakDone', settings.tone, to) : pick('focusDone', settings.tone, to),
    // Nearly black like the Clock app's timer, with a breath of the app colour.
    bg: [mix(c.glow[1], '#000000', 0.55), mix(c.glow[1], '#000000', 0.8), '#000000'],
    // The app colour, lifted so it reads on the dark card.
    ring: kind === 'break' ? BREAK_RING : mix(c.swatch[0], '#FFFFFF', 0.3),
    icon: kind === 'break' ? 'cup.and.saucer.fill' : kind === 'stopwatch' ? 'stopwatch.fill' : 'timer',
  };
}
