import { useSyncExternalStore } from 'react';
import type { HostInstance } from 'react-native';

import { tk } from '@/lib/i18n';

/**
 * The first-time app tour: dims the screen and lights up one control at a
 * time with a short tip. Right after the "You're all set" burst we first ask
 * "Want a quick tour?"; it only starts on "Yes, show me". It also starts
 * whenever it's picked from Settings.
 *
 * Controls take part by wrapping themselves in <TourSpot id="…">. A step whose
 * control isn't on screen (e.g. no habits yet) is skipped.
 */
export type TourRoute = '/' | '/habits' | '/goals' | '/reminders' | '/focus';

export interface TourStep {
  /** The TourSpot id to light up. */
  spot: string;
  /** The tab it lives on. */
  route: TourRoute;
  title: string;
  body: string;
  /** Lives in the tab bar, so it may sit lower than everything else. */
  low?: boolean;
}

// Marked with tk(), translated with t() where they're shown.
export const TOUR_STEPS: TourStep[] = [
  { spot: 'today.week', route: '/', title: tk('Pick a day'), body: tk('Tap a day to see its plan, or swipe for other weeks. The little arrow folds the week away, and the big title opens the month.') },
  { spot: 'today.add', route: '/', title: tk('Plan your day'), body: tk('Tap + Add, or type in the box under your plans, like “Gym at 7am”. Tick the circle when it’s done.') },
  { spot: 'today.count', route: '/', title: tk('Your score'), body: tk('How many of today’s plans you’ve done. Tap it to see your progress.') },
  { spot: 'habits.tick', route: '/habits', title: tk('Tick a habit'), body: tk('Done it today? Tap its icon to tick it off. Tap the name to edit it.') },
  { spot: 'habits.add', route: '/habits', title: tk('Add a habit'), body: tk('Start with one small thing. Hold the + for ideas, or hold a habit to move it.') },
  { spot: 'goals.folders', route: '/goals', title: tk('Goal folders'), body: tk('Tap the title to switch folders or make a new one, like “2027” or “Gym”.') },
  { spot: 'goals.add', route: '/goals', title: tk('Add a goal'), body: tk('Break a goal into steps, or track a number.') },
  { spot: 'reminders.switch', route: '/reminders', title: tk('Reminders and countdowns'), body: tk('Switch between things to remember and the days you’re counting down to. Your notes are at the top.') },
  { spot: 'focus.start', route: '/focus', title: tk('Focus'), body: tk('Pick what you’re working on, then press play. Tap the clock to change the length.') },
  { spot: 'tabs.bar', route: '/', low: true, title: tk('Hold a tab'), body: tk('Press and hold any tab for shortcuts, like Tomorrow, Notes or the stopwatch. Slide onto one and let go. The bar shrinks while you scroll.') },
  { spot: 'today.me', route: '/', title: tk('You and your settings'), body: tk('Your profile, look and backups. Open Widgets to style your Lock Screen Today card and Home Screen widgets. You can take this tour again here.') },
];

// ---- Spots ----

const spots = new Map<string, HostInstance>();

/** Returns the cleanup that forgets it again (only if it's still the one registered). */
export function registerSpot(id: string, node: HostInstance) {
  spots.set(id, node);
  return () => {
    if (spots.get(id) === node) spots.delete(id);
  };
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where a spot is on screen right now, or null if it isn't showing. */
export function measureSpot(id: string): Promise<Rect | null> {
  const node = spots.get(id);
  if (!node?.measureInWindow) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      node.measureInWindow((x: number, y: number, w: number, h: number) => resolve(w > 0 && h > 0 ? { x, y, w, h } : null));
    } catch {
      resolve(null);
    }
  });
}

// ---- Open / closed ----

let step = -1;
/** Set by setup; the tour is offered once the "You're all set" burst is gone. */
let queued = false;
/** True while the "Want a quick tour?" card is showing. */
let offering = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const tourStep = () => step;
export const tourOffered = () => offering;

export function subscribeTour(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

const tourOpen = () => step >= 0 || offering;

/** True while the tour, or its "Want a quick tour?" card, is on screen. */
export function useTourOpen() {
  return useSyncExternalStore(subscribeTour, tourOpen, tourOpen);
}

export function startTour() {
  queued = false;
  offering = false;
  step = 0;
  emit();
}

export function queueTour() {
  queued = true;
}

/** Called when the "You're all set" burst closes: ask before starting. */
export function startQueuedTour() {
  if (!queued) return;
  queued = false;
  offering = true;
  emit();
}

/** "Not now": no tour. It's still in Settings. */
export function declineTour() {
  offering = false;
  emit();
}

export function goToStep(i: number) {
  step = i >= 0 && i < TOUR_STEPS.length ? i : -1;
  emit();
}

export function endTour() {
  goToStep(-1);
}
