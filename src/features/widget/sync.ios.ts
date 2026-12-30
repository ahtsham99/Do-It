import { addUserInteractionListener } from 'expo-widgets';

import { offset } from '@/demo/boot'; // TEST BUILD ONLY

import { todayKey } from '@/lib/dates';
import { applyWidgetTaps } from '@/store/actions/widget';
import type { AppState } from '@/store/types';

import { nextPartChange, todayActivityProps, type TodayActivityProps } from './activity';
import { activityArtDir } from './activityArt.ios';
import { glossyArtFiles } from './glossyArt.ios';
import { ensureWidgetFonts } from './widgetFonts.ios';
import AddPlanWidget from './AddPlanWidget';
import CountdownWidget from './CountdownWidget';
import FocusWidget from './FocusWidget';
import HabitsWidget from './HabitsWidget';
import NotesWidget from './NotesWidget';
import RemindersWidget from './RemindersWidget';
import StreakWidget from './StreakWidget';
import FocusActivity from './FocusActivity';
import { focusActivityProps } from './focusActivity';
import TodayActivity from './TodayActivity';
import TodayWidget from './TodayWidget';
import { widgetTheme, type WidgetTheme } from './theme';
import { addPlanTimeline, collectActions, plistSafe, countdownTimeline, focusTimeline, habitsTimeline, iconsOnWidgets, notesTimeline, remindersTimeline, streakTimeline, widgetTimeline } from './plan';

type Entry = { date: Date; props: object };
type AnyWidget = { updateTimeline(entries: Entry[]): void; getTimeline(): Promise<{ props?: object | null }[]> };

/** Widgets whose rows can be ticked; their timelines may hold taps not yet in the app. */
const TAPPABLE: AnyWidget[] = [TodayWidget, HabitsWidget, RemindersWidget] as unknown as AnyWidget[];

const last = new Map<string, string>();
let chain: Promise<unknown> = Promise.resolve();

/**
 * Copy ticks made on the widgets into the app. Must run before any widget is
 * redrawn, because redrawing replaces the widget's timeline (and its taps).
 * Returns true if there were taps, so the caller redraws even if nothing changed.
 */
async function drain(): Promise<boolean> {
  const timelines = await Promise.all(TAPPABLE.map((w) => w.getTimeline().catch(() => [])));
  // Ticks made on the Lock Screen card wait on the card itself.
  timelines.push(activityProps().map((props) => ({ props })));
  const actions = collectActions(timelines as { props?: { queue?: unknown } | null }[][]);
  if (!actions.length) return false;
  applyWidgetTaps(actions);
  return true;
}

function push(name: string, widget: AnyWidget, list: Entry[], force: boolean, theme: WidgetTheme) {
  // Every widget gets the app's colours and font along with its data.
  const entries = list.map((e) => ({ ...e, props: plistSafe({ ...e.props, theme }) }));
  const key = JSON.stringify(entries.map((e) => [e.date.getTime() > Date.now() ? e.date.toISOString() : 'now', e.props]));
  if (!force && last.get(name) === key) return;
  widget.updateTimeline(entries.map((e) => ({ ...e, date: new Date(e.date.getTime() - offset()) }))); // TEST BUILD ONLY: iOS goes by its own clock
  last.set(name, key);
}

/**
 * Bring widget taps in, then redraw every widget from the app's data.
 * Runs one at a time so two syncs can't interleave and lose a tap.
 */
export function syncWidget(getState: () => AppState): Promise<void> {
  const run = async () => {
    if (!getState().hydrated) return;
    // The font and picture files go in place before the taps are read: a tap
    // made between reading them and the redraw below would be lost.
    await ensureWidgetFonts();
    const art = await glossyArtFiles(iconsOnWidgets(getState(), todayKey()));
    const hadTaps = await drain();
    const state = getState();
    const today = todayKey();
    const theme = widgetTheme(state.settings);
    push('TodayWidget', TodayWidget as unknown as AnyWidget, widgetTimeline(state, today, art), hadTaps, theme);
    push('HabitsWidget', HabitsWidget as unknown as AnyWidget, habitsTimeline(state, today, art), hadTaps, theme);
    push('RemindersWidget', RemindersWidget as unknown as AnyWidget, remindersTimeline(state, today), hadTaps, theme);
    push('CountdownWidget', CountdownWidget as unknown as AnyWidget, countdownTimeline(state, today, art), false, theme);
    push('StreakWidget', StreakWidget as unknown as AnyWidget, streakTimeline(state, today), false, theme);
    push('NotesWidget', NotesWidget as unknown as AnyWidget, notesTimeline(state), false, theme);
    push('AddPlanWidget', AddPlanWidget as unknown as AnyWidget, addPlanTimeline(state, today), false, theme);
    push('FocusWidget', FocusWidget as unknown as AnyWidget, focusTimeline(state), false, theme);
    await syncFocusActivity(state);
    await syncTodayActivity(state, today, hadTaps);
  };
  const next = chain.then(run, run);
  chain = next.catch(() => {});
  return next;
}

/** Called when a widget button is tapped while the app happens to be running. */
export function onWidgetTap(fn: () => void) {
  const sub = addUserInteractionListener(() => fn());
  return () => sub.remove();
}

let lastActivity = '';
/** Until when the card shows outside its usual hours (ms), after it's switched on. */
let showUntil = 0;

/**
 * The person just switched the Today card on: show it right away, even late
 * at night when it would normally wait for the morning, so the switch
 * visibly works. Lasts 2 hours; after that the usual hours apply again.
 */
export function showTodayCardNow() {
  showUntil = Date.now() + 2 * 60 * 60 * 1000;
}

/** What the running Lock Screen cards show now, including their own taps and page. */
function activityProps(): Partial<TodayActivityProps>[] {
  try {
    return TodayActivity.getInstances()
      .map((a) => a.getProps())
      .filter((p): p is TodayActivityProps => !!p);
  } catch {
    return [];
  }
}

/**
 * The full-colour "Today" card on the Lock Screen (Live Activity). iOS only
 * lets the app start one while it's open, so it appears the first time the app
 * is opened in the day (a tap on the morning briefing does it) and then keeps
 * up as plans are ticked. It's shown from the morning until the night
 * plan-tomorrow time, and goes away once everything's done.
 */
async function syncTodayActivity(state: AppState, today: string, force: boolean) {
  try {
    const { settings } = state;
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const until = settings.planTomorrowOn ? settings.planTomorrowTime : '22:00';
    const inWindow = (hm >= '04:00' && (until < '05:00' || hm < until)) || now.getTime() < showUntil;
    const props = settings.todayCardOn !== false && settings.notificationsEnabled && inWindow ? todayActivityProps(state, today, now) : null;
    if (props) props.artDir = await activityArtDir();
    if (props) { props.parts = props.parts.map((x) => ({ ...x, at: x.at - offset() })); props.endsAt -= offset(); } // TEST BUILD ONLY
    // The stale time is the next change of greeting (afternoon, evening…): iOS
    // redraws the card then. Keyed in so each app open re-arms it.
    const staleAt = props ? new Date(props.endsAt) : null; // TEST BUILD ONLY
    const key = JSON.stringify([props, staleAt?.getTime()]);
    const again = restartToday;
    restartToday = false;
    if (key === lastActivity && !force && !again) return;
    let running = TodayActivity.getInstances();
    if (again && props && running.length) {
      // Keep the page the person was on, then start it fresh after the focus card.
      props.page = running[0]?.getProps()?.page ?? 0;
      await Promise.all(running.map((a) => a.end('immediate')));
      running = [];
    }
    // Stay on the page the person flipped to on the Lock Screen (the card
    // clamps it if there are fewer pages now).
    if (props && running.length) props.page = running[0]?.getProps()?.page ?? 0;
    if (!props) {
      await Promise.all(running.map((a) => a.end('immediate')));
    } else if (props.allDone) {
      // Leave the finished card up for a moment of pride, then let iOS clear it.
      await Promise.all(running.map((a) => a.end('default', props)));
    } else if (running.length) {
      await running[0].update(props, staleAt ?? undefined);
      await Promise.all(running.slice(1).map((a) => a.end('immediate')));
    } else {
      // start() also clears any older card iOS has ended but still shows
      // (8-hour limit), which getInstances() can't see (expo-widgets patch).
      TodayActivity.start(props, 'doit:///', staleAt ?? undefined);
    }
    lastActivity = key;
  } catch (e) {
    // Live Activities switched off in iOS Settings, or an older iOS.
    console.warn('[live activity]', e);
  }
}

let lastFocus = '';
/** Set when a focus card starts: the Today card is started again after it. */
let restartToday = false;

/**
 * The focus timer on the Lock Screen and in the Dynamic Island (Live
 * Activity). It starts with a session (iOS only lets the app start one while
 * it's open, which it is when a session starts), follows pause and resume, and
 * goes away when the session ends. iOS ticks the clock itself in between.
 */
async function syncFocusActivity(state: AppState) {
  try {
    const props = focusActivityProps(state);
    if (props) { props.from -= offset(); props.to -= offset(); } // TEST BUILD ONLY
    // Only real changes redraw the card: the clock's span moves with the time
    // while paused, and the running clock's text isn't shown (iOS ticks it).
    const key = JSON.stringify(props && (props.status === 'paused' ? { ...props, from: 0, to: 0 } : { ...props, shown: '' }));
    if (key === lastFocus) return;
    const running = FocusActivity.getInstances();
    if (!props) {
      await Promise.all(running.map((a) => a.end('immediate')));
    } else {
      // iOS redraws the card when the timer runs out, so it can say it's done.
      const stale = props.status === 'running' && props.kind !== 'stopwatch' ? new Date(props.to) : undefined;
      if (running.length) {
        await running[0].update(props, stale);
        await Promise.all(running.slice(1).map((a) => a.end('immediate')));
      } else {
        FocusActivity.start(props, 'doit:///focus', stale);
        // iOS gives the Dynamic Island to whichever of our cards started
        // first. Start the Today card again behind the new focus card, so the
        // running clock is the one shown wide (and on top on the Lock Screen).
        restartToday = true;
      }
    }
    lastFocus = key;
  } catch (e) {
    // Live Activities switched off in iOS Settings, or an older iOS.
    console.warn('[focus activity]', e);
  }
}
