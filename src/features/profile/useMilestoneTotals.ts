import { useMemo } from 'react';

import { useNudges } from '@/features/nudges/useNudges';
import { useStore } from '@/store/store';

import { computeTotals, type Totals } from './milestones';

/** What the milestones count. Archived habits still count: earned is earned. */
export function useMilestoneTotals(): Totals {
  const tasks = useStore((x) => x.tasks);
  const habits = useStore((x) => x.habits);
  const sessions = useStore((x) => x.sessions);
  const reminders = useStore((x) => x.reminders);
  const goals = useStore((x) => x.goals);
  const stats = useStore((x) => x.stats);
  const { bestStreak } = useNudges();
  return useMemo(
    () => computeTotals({ tasks, habits, sessions, reminders, goals, stats, bestStreak }),
    [tasks, habits, sessions, reminders, goals, stats, bestStreak],
  );
}
