import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type TimerState } from '@/store/types';

import { focusActivityProps } from '../focusActivity';

const now = 1_800_000_000_000;
const state = (timer: Partial<TimerState>): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  goalFolders: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true },
  stats: DEFAULT_STATS,
  timer: { ...DEFAULT_TIMER, ...timer },
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
});

describe('focusActivityProps', () => {
  it('shows nothing when no session is going', () => {
    expect(focusActivityProps(state({ status: 'idle' }), now)).toBeNull();
  });

  it('counts a running timer down to its end', () => {
    const p = focusActivityProps(state({ status: 'running', mode: 'focus', durationSec: 1500, endsAt: now + 600_000, label: 'Essay', rounds: 4, round: 2 }), now)!;
    expect(p.kind).toBe('focus');
    expect(p.to).toBe(now + 600_000);
    // The span is the whole session, so the bar shows 10 of 25 minutes left.
    expect(p.from).toBe(now + 600_000 - 1_500_000);
    expect(p.label).toBe('Essay');
    expect(p.round).toBe('Round 2 of 4');
    expect(p.title).toBe('FOCUSING');
  });

  it('freezes a paused timer on the time left', () => {
    const p = focusActivityProps(state({ status: 'paused', durationSec: 1500, remainingSec: 754, endsAt: null }), now)!;
    expect(p.status).toBe('paused');
    expect(p.shown).toBe('12:34');
    expect(p.progress).toBeCloseTo(754 / 1500);
    expect(p.title).toBe('PAUSED');
  });

  it('counts a stopwatch up from when it started', () => {
    const cap = 4 * 3600;
    const p = focusActivityProps(state({ status: 'running', countUp: true, durationSec: cap, endsAt: now + cap * 1000 - 65_000 }), now)!;
    expect(p.kind).toBe('stopwatch');
    expect(now - p.from).toBe(65_000);
    expect(p.round).toBe('');
  });

  it('uses the break colour and words on a break', () => {
    const p = focusActivityProps(state({ status: 'running', mode: 'break', durationSec: 300, endsAt: now + 100_000 }), now)!;
    expect(p.kind).toBe('break');
    expect(p.ring).toBe('#F2C14E');
    expect(p.doneTitle).toBe('Break’s over');
  });
});
