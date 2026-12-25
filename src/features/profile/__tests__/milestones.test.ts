import { describe, expect, it } from '@jest/globals';

import { computeTotals, milestones, milestonesByGroup, MILESTONE_COUNT } from '../milestones';

const base = { tasks: [], habits: [], sessions: [], reminders: [], goals: [], stats: { activeDays: [], plannedDays: [] }, bestStreak: 0 };
const meta = { createdAt: 1, updatedAt: 1 };

describe('milestones', () => {
  it('starts with nothing earned', () => {
    const t = computeTotals(base);
    expect(milestones(t).filter((m) => m.done)).toHaveLength(0);
    expect(milestones(t)).toHaveLength(MILESTONE_COUNT);
    expect(milestonesByGroup(t).reduce((n, g) => n + g.items.length, 0)).toBe(MILESTONE_COUNT);
  });

  it('has unique ids', () => {
    const ids = milestones(computeTotals(base)).map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('counts bounce backs and comebacks from the days you showed up', () => {
    const t = computeTotals({ ...base, stats: { activeDays: ['2026-12-01', '2026-12-03', '2026-12-04', '2026-12-10', '2026-12-11'], plannedDays: ['2026-12-01'] } });
    expect(t.bounceBacks).toBe(1); // 1 → 3
    expect(t.comebacks).toBe(1); // 4 → 10
    expect(t.activeDays).toBe(5);
    expect(t.plannedDays).toBe(1);
    expect(t.newYearDays).toBe(0);
    expect(computeTotals({ ...base, stats: { activeDays: ['2026-01-01'], plannedDays: [] } }).newYearDays).toBe(1);
  });

  it('finds perfect days, owned misses and the longest habit run', () => {
    const task = (id: string, completedDates: string[], missedDates: string[] = []) => ({ ...meta, id, title: id, date: '2026-12-01', reminder: null, repeat: 'daily' as const, completedDates, missedDates });
    const t = computeTotals({
      ...base,
      tasks: [task('a', ['2026-12-01', '2026-12-02']), task('b', ['2026-12-01', '2026-12-02']), task('c', ['2026-12-01', '2026-12-02'], ['2026-12-02'])],
      habits: [
        { ...meta, id: 'h', name: 'h', icon: '', color: '', frequency: 'daily', timesPerWeek: 7, history: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'] },
        { ...meta, id: 'g', name: 'g', icon: '', color: '', frequency: 'daily', timesPerWeek: 7, history: ['2026-12-01'], archived: true },
      ],
    });
    expect(t.perfectDays).toBe(1); // the 2nd had a miss
    expect(t.perfectRun).toBe(1);
    expect(t.missesOwned).toBe(1);
    expect(t.plansDone).toBe(6);
    expect(t.bestHabitRun).toBe(3);
    expect(t.mostHabitsInDay).toBe(2);
    expect(t.checkIns).toBe(5); // archived habits still count
  });

  it('counts the milestones saved from v12 on', () => {
    const t = computeTotals({
      ...base,
      tasks: [
        { ...meta, id: 'a', title: 'a', date: '2026-12-05', reminder: null, repeat: 'none', completedDates: ['2026-12-05'], pushedBack: 3 },
        { ...meta, id: 'b', title: 'b', date: '2026-12-05', reminder: null, repeat: 'none', completedDates: [], pushedBack: 5 },
      ],
      stats: {
        activeDays: ['2026-11-01', '2026-12-02'],
        plannedDays: [],
        earlyDays: ['2026-12-01'],
        plannedAheadDays: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05'],
        promiseDay: '2026-11-01',
      },
    });
    expect(t.finallyDone).toBe(1);
    expect(t.earlyDays).toBe(1);
    expect(t.plannedAheadRun).toBe(3);
    expect(t.keptPromise).toBe(1);
    // Older data without them: nothing earned, nothing breaks.
    const old = computeTotals(base);
    expect([old.finallyDone, old.earlyDays, old.plannedAheadRun, old.keptPromise]).toEqual([0, 0, 0, 0]);
  });
});
