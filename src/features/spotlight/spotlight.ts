import { useSyncExternalStore } from 'react';

import type { DayKey } from '@/lib/dates';

/**
 * "Look here": the one plan or reminder a tapped notification is about.
 * The screen that shows it scrolls to it and lights it up for a few seconds,
 * so opening the app from a reminder lands you on the thing to do.
 */
export type SpotlightTarget = { kind: 'task'; id: string; day: DayKey } | { kind: 'reminder'; id: string };
/** Also "look at this day" (the plan-tomorrow nudge): Today switches to it, nothing glows. */
export type SpotlightRequest = SpotlightTarget | { kind: 'day'; day: DayKey };

/** How long the glow stays on the row. */
export const SPOTLIGHT_MS = 3200;
/**
 * A request that no screen picked up within this time is dropped (a cold
 * launch can take a while to load saved data, so this is generous).
 */
const STALE_MS = 15_000;

let current: (SpotlightRequest & { at: number; seq: number }) | null = null;
let seq = 0;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Point at something. Replaces any earlier spotlight. */
export function spotlight(target: SpotlightRequest) {
  current = { ...target, at: Date.now(), seq: ++seq };
  emit();
}

/** The live spotlight, or null when there's none (or it went stale). */
export function getSpotlight() {
  if (current && Date.now() - current.at > STALE_MS) current = null;
  return current;
}

/** Turn it off, but only if it's still the one the caller saw. */
export function clearSpotlight(which?: number) {
  if (!current || (which != null && current.seq !== which)) return;
  current = null;
  emit();
}

export function subscribeSpotlight(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Re-renders on every change and returns the live spotlight. (Read through
 * useSyncExternalStore: the React Compiler would otherwise keep the first
 * value it saw, so a later notification tap never lit anything up.)
 */
export function useSpotlight() {
  return useSyncExternalStore(subscribeSpotlight, getSpotlight, getSpotlight);
}

export function isSpotlit(s: ReturnType<typeof getSpotlight>, target: SpotlightTarget) {
  if (!s || s.kind === 'day' || s.kind !== target.kind || s.id !== target.id) return false;
  return s.kind === 'reminder' || (target.kind === 'task' && s.day === target.day);
}

// ---- The dimmed "look here" overlay ----

/** Where the lit row sits on screen (window coordinates), with the hole's corner radius. */
export type SpotHole = { x: number; y: number; w: number; h: number; r: number; seq: number };

let hole: SpotHole | null = null;
const holeListeners = new Set<() => void>();

/** Dim the screen around this box (the row a notification opened). */
export function showSpotHole(h: SpotHole) {
  hole = h;
  holeListeners.forEach((l) => l());
}

/**
 * Lift the dim layer and finish the spotlight it was showing. With `keep`, the
 * spotlight stays (the row is only being redrawn and will light up again).
 */
export function hideSpotHole(keep?: boolean) {
  if (!hole) return;
  const seq = hole.seq;
  hole = null;
  holeListeners.forEach((l) => l());
  if (!keep) clearSpotlight(seq);
}

export const getSpotHole = () => hole;

export function subscribeSpotHole(fn: () => void) {
  holeListeners.add(fn);
  return () => {
    holeListeners.delete(fn);
  };
}
