import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { AppState as App } from 'react-native';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Task } from '@/store/types';

import type { NotificationTarget } from '../plan';

import { markSeen, rescheduleAll } from '..';

interface Shown {
  date: number;
  request: { identifier: string; content: { data: { target?: NotificationTarget } } };
}

/** An iPhone: the number on the app's icon, what's in Notification Centre, and what's still to come. */
const mockPhone = { allowed: true, number: null as number | null, shown: [] as Shown[], pending: new Map<string, number | undefined>() };

jest.mock('expo-asset', () => ({ Asset: { fromModule: () => ({ localUri: null, downloadAsync: async () => {} }) } }));
jest.mock('expo-notifications', () => ({
  SchedulableTriggerInputTypes: { DATE: 'date' },
  getPermissionsAsync: async () => ({ granted: mockPhone.allowed }),
  setBadgeCountAsync: async (n: number) => {
    mockPhone.number = n;
    return true;
  },
  getPresentedNotificationsAsync: async () => mockPhone.shown,
  dismissNotificationAsync: async (id: string) => void (mockPhone.shown = mockPhone.shown.filter((n) => n.request.identifier !== id)),
  getAllScheduledNotificationsAsync: async () => [...mockPhone.pending.keys()].map((identifier) => ({ identifier, content: {} })),
  cancelScheduledNotificationAsync: async (id: string) => void mockPhone.pending.delete(id),
  scheduleNotificationAsync: async (n: { identifier: string; content: { badge?: number } }) => void mockPhone.pending.set(n.identifier, n.content.badge),
}));

const DAY = '2026-12-28';
const at = (time: string) => new Date(`${DAY}T${time}:00`);
const plan = (id: string, time: string, over: Partial<Task> = {}): Task => ({ id, createdAt: 0, updatedAt: 0, title: id, date: DAY, time, reminder: 0, repeat: 'none', completedDates: [], ...over });
const state = (tasks: Task[], settings: Partial<AppState['settings']> = {}): AppState => ({
  hydrated: true,
  tasks,
  habits: [],
  goalFolders: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true, notificationsEnabled: true, ...settings },
  stats: DEFAULT_STATS,
  timer: DEFAULT_TIMER,
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
});
/** It came in at `time`. iPhone gives that in seconds. */
const came = (identifier: string, time: string, target?: NotificationTarget): Shown => ({ date: at(time).getTime() / 1000, request: { identifier, content: { data: { target } } } });
const app = (now: 'active' | 'background') => void (App.currentState = now);

describe('the number on the app’s icon, on the phone', () => {
  beforeEach(() => {
    Object.assign(mockPhone, { allowed: true, number: null, shown: [], pending: new Map() });
    jest.useFakeTimers();
  });
  afterEach(() => void jest.useRealTimers());

  it('is what’s due while the app is open, whatever Notification Centre still shows', async () => {
    app('active');
    jest.setSystemTime(at('09:30'));
    mockPhone.shown = [came(`plan-${DAY}`, '08:00'), came(`task-gym-${DAY}`, '09:00', { kind: 'task', id: 'gym', day: DAY })];
    await rescheduleAll(state([plan('gym', '09:00'), plan('call', '12:30')]));
    expect(mockPhone.number).toBe(1);
    // The next notification brings its own number, for when the app is closed by then.
    expect(mockPhone.pending.get(`task-call-${DAY}`)).toBe(2);

    await rescheduleAll(state([plan('gym', '09:00', { completedDates: [DAY] }), plan('call', '12:30')]));
    expect(mockPhone.number).toBe(0);
    expect(mockPhone.pending.get(`task-call-${DAY}`)).toBe(1);
  });

  it('keeps counting what nobody has seen when the app only runs behind the screen (Snooze on a notification)', async () => {
    app('active');
    jest.setSystemTime(at('08:30'));
    markSeen();
    app('background');
    jest.setSystemTime(at('09:05'));
    mockPhone.shown = [came(`plan-${DAY}`, '08:00'), came('goals', '08:45'), came(`task-gym-${DAY}`, '09:00', { kind: 'task', id: 'gym', day: DAY })];
    // The gym was put off to 09:15; "Good morning" was seen at 08:30; only the one from 08:45 is new.
    await rescheduleAll(state([plan('gym', '09:00', { snoozedUntil: at('09:15').getTime() })]));
    expect(mockPhone.number).toBe(1);
    expect(mockPhone.pending.get('snooze-gym')).toBe(2);
  });

  it('is gone when notifications are off, in the app or on the phone', async () => {
    app('active');
    jest.setSystemTime(at('09:30'));
    await rescheduleAll(state([plan('gym', '09:00')], { notificationsEnabled: false }));
    expect(mockPhone.number).toBe(0);
    mockPhone.number = null;
    mockPhone.allowed = false;
    await rescheduleAll(state([plan('gym', '09:00')]));
    expect(mockPhone.number).toBe(0);
    expect(mockPhone.pending.size).toBe(0);
  });
});
