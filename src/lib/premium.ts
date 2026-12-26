import { useStore } from '@/store/store';
import type { Plan } from '@/store/types';

import { own } from './own';

/**
 * Premium tier scaffolding. Everything is free today; when a paid tier ships,
 * gate features by checking `useEntitlements()` / `<PremiumGate>` and wire
 * `setPlan` to the purchase provider (e.g. RevenueCat / StoreKit / Stripe).
 *
 * The plan must then come from the purchase Apple has verified, every launch,
 * and never from what's saved: a backup is a text file anyone can edit, which
 * is why a saved 'premium' is dropped on its way in (`plan` in store/safeData).
 */
/**
 * Whether Premium can actually be bought. Until purchases ship, every plan /
 * upgrade UI stays hidden (App Review rejects placeholder purchase screens).
 * Flip to true once a purchase provider is wired up.
 */
export const PREMIUM_AVAILABLE = false;

/**
 * Whether locked Premium items (palettes, colours, icons) should be shown.
 * App Review rejects locked or "coming soon" content that can't be bought,
 * so they stay hidden until purchases ship. Unlocked users always see them.
 */
export const showLockedPremium = (unlocked: boolean) => unlocked || PREMIUM_AVAILABLE;

export type Feature =
  | 'unlimitedHabits'
  | 'unlimitedCountdowns'
  | 'cloudSync'
  | 'themes'
  | 'advancedStats'
  | 'customNudges'
  | 'premiumIcons'
  /** One missed day pauses the streak instead of ending it. */
  | 'streakGrace';

export interface Limits {
  habits: number;
  countdowns: number;
}

const PLANS: Record<Plan, { features: Feature[]; limits: Limits }> = {
  free: {
    // Generous for now — tighten these when Pro launches.
    features: ['unlimitedHabits', 'unlimitedCountdowns'],
    limits: { habits: Infinity, countdowns: Infinity },
  },
  premium: {
    features: ['unlimitedHabits', 'unlimitedCountdowns', 'cloudSync', 'themes', 'advancedStats', 'customNudges', 'premiumIcons', 'streakGrace'],
    limits: { habits: Infinity, countdowns: Infinity },
  },
};

export function entitlementsFor(plan: Plan) {
  const p = own(PLANS, plan) ?? PLANS.free;
  return {
    plan,
    isPremium: plan === 'premium',
    limits: p.limits,
    has: (f: Feature) => p.features.includes(f),
  };
}

export function useEntitlements() {
  const plan = useStore((s) => s.settings.plan);
  return entitlementsFor(plan);
}
