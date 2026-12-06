import { describe, expect, it } from '@jest/globals';

import { setStorageDriver } from '@/lib/storage';

import { STOPWATCH_CAP_MIN, elapsedSec, finishStopwatch, pauseTimer, shownSec, startTimer } from '../actions/timer';
import { getState, setState } from '../store';

const mem = new Map<string, string>();
setStorageDriver({ getItem: async (k) => mem.get(k) ?? null, setItem: async (k, v) => void mem.set(k, v), removeItem: async (k) => void mem.delete(k) });

describe('stopwatch', () => {
  it('counts up and saves the elapsed time as a finished session', () => {
    startTimer({ minutes: STOPWATCH_CAP_MIN, countUp: true, label: 'Read' });
    const t0 = getState().timer;
    expect(t0.countUp).toBe(true);
    // Pretend 12 minutes went by.
    setState(() => ({ timer: { ...t0, endsAt: t0.endsAt! - 12 * 60_000 } }));
    expect(Math.round(shownSec(getState().timer) / 60)).toBe(12);
    pauseTimer();
    expect(Math.round(elapsedSec(getState().timer) / 60)).toBe(12);
    const before = getState().sessions.length;
    expect(finishStopwatch()).toBe(12);
    const s = getState().sessions.at(-1)!;
    expect(getState().sessions.length).toBe(before + 1);
    expect(s).toMatchObject({ minutes: 12, plannedMin: 12, completed: true, label: 'Read', mode: 'focus' });
    expect(getState().timer.status).toBe('idle');
    expect(getState().timer.countUp).toBeUndefined();
  });

  it('keeps nothing for under a minute', () => {
    startTimer({ minutes: STOPWATCH_CAP_MIN, countUp: true });
    const before = getState().sessions.length;
    expect(finishStopwatch()).toBe(0);
    expect(getState().sessions.length).toBe(before);
  });

  it('timers still count down', () => {
    startTimer({ minutes: 25 });
    expect(getState().timer.countUp).toBeUndefined();
    expect(Math.round(shownSec(getState().timer) / 60)).toBe(25);
  });
});
