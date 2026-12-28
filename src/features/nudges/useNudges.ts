import { useMemo } from 'react';

import { isOpen, occurrencesOn, overdue, type Occurrence } from '@/features/tasks/logic';
import { timeFromDate, toKey } from '@/lib/dates';
import { hasStreakGrace, streakInfo } from '@/store/actions/stats';
import { useSettings, useTasks } from '@/store/hooks';
import { useStore } from '@/store/store';

import { dueSince } from './due';
import { useNow } from './useNow';

export interface NudgeState {
  today: string;
  now: Date;
  todays: Occurrence[];
  open: Occurrence[];
  overdue: Occurrence[];
  /** Plans whose alert has gone off today and still waits (the Due now banner). */
  dueReminders: Occurrence[];
  planned: boolean;
  streak: number;
  /** Yesterday was missed; being active today keeps the streak going. */
  streakPaused: boolean;
  bestStreak: number;
  activeToday: boolean;
  evening: boolean;
  streakAtRisk: boolean;
}

export function useNudges(): NudgeState {
  const now = useNow();
  const tasks = useTasks();
  const stats = useStore((s) => s.stats);
  const { eveningCheckTime, plan } = useSettings();

  return useMemo(() => {
    const today = toKey(now);
    const time = timeFromDate(now);
    const todays = occurrencesOn(tasks, today);
    const open = todays.filter(isOpen);
    const late = overdue(tasks, today, time);
    const dueReminders = open.filter((o) => dueSince(o.task, today, now.getTime()) !== null);
    const activeToday = stats.activeDays.includes(today);
    const { streak, paused: streakPaused } = streakInfo(stats.activeDays, today, hasStreakGrace(plan));
    const evening = time >= eveningCheckTime;
    return {
      today,
      now,
      todays,
      open,
      overdue: late,
      dueReminders,
      planned: stats.plannedDays.includes(today),
      streak,
      streakPaused,
      bestStreak: Math.max(stats.bestStreak, streak),
      activeToday,
      evening,
      streakAtRisk: streak > 0 && !activeToday && time >= '18:00',
    };
  }, [now, tasks, stats, eveningCheckTime, plan]);
}
