import { describe, expect, it } from '@jest/globals';

import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type ReminderItem, type Task } from '@/store/types';

import { badgeAt } from '../badge';
import { planNotifications } from '../plan';

const DAY = '2026-12-28';
const NEXT = '2026-12-29';
const at = (time: string, day = DAY) => new Date(`${day}T${time}:00`);
const ms = (time: string, day = DAY) => at(time, day).getTime();

const plan = (id: string, time: string, over: Partial<Task> = {}): Task => ({ id, createdAt: 0, updatedAt: 0, title: id, date: DAY, time, reminder: 0, repeat: 'none', completedDates: [], ...over });
const reminder = (id: string, when: number, over: Partial<ReminderItem> = {}): ReminderItem => ({ id, createdAt: 0, updatedAt: 0, listId: DEFAULT_LISTS[0].id, title: id, done: false, remindAt: when, ...over });

/** Good morning at 8, plan tomorrow at 22:00, nothing else unless asked for. */
const state = (over: Partial<AppState> = {}, settings: Partial<AppState['settings']> = {}): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  goalFolders: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true, dailyPromptTime: '08:00', planTomorrowOn: true, planTomorrowTime: '22:00', ...settings },
  stats: DEFAULT_STATS,
  timer: DEFAULT_TIMER,
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
  ...over,
});

/** The number on the icon as each of the next notifications comes in: "08:00 plan-2026-12-28 → 1". */
const numbers = (s: AppState, now: Date, until: Date, unread?: Parameters<typeof planNotifications>[2]) =>
  planNotifications(s, now, unread)
    .filter((n) => n.date <= until)
    .map((n) => `${n.date.toTimeString().slice(0, 5)} ${n.id} → ${n.badge}`);

describe('the number on the app’s icon', () => {
  it('right now: what’s due, like the bell in the app', () => {
    const s = { tasks: [plan('a', '09:00'), plan('b', '10:00'), plan('c', '18:00')], reminders: [reminder('r', ms('09:30')), reminder('later', ms('20:00'))] };
    expect(badgeAt(s, at('10:29'), [])).toBe(3);
    expect(badgeAt({ tasks: [], reminders: [] }, at('10:29'), [])).toBe(0);
  });

  it('leaves out what was ticked, missed, snoozed, deleted or closed with ✕', () => {
    const tasks = [
      plan('done', '09:00', { completedDates: [DAY] }),
      plan('missed', '09:00', { missedDates: [DAY] }),
      plan('later', '09:00', { snoozedUntil: ms('12:00') }),
      plan('gone', '09:00', { deletedAt: ms('09:10') }),
      plan('closed', '09:00', { alertClosedAt: ms('09:10') }),
      plan('yesterday', '09:00', { date: '2026-12-27' }),
    ];
    const reminders = [reminder('done', ms('09:00'), { done: true }), reminder('later', ms('09:00'), { snoozedUntil: ms('12:00') })];
    expect(badgeAt({ tasks, reminders }, at('10:29'), [])).toBe(0);
    expect(badgeAt({ tasks, reminders }, at('12:00'), [])).toBe(2);
  });

  it('goes up as notifications come in while the app is closed', () => {
    const s = state({ tasks: [plan('gym', '09:00'), plan('call', '12:30')], reminders: [reminder('milk', ms('17:00'))] });
    expect(numbers(s, at('07:00'), at('23:00'))).toEqual([
      '08:00 plan-2026-12-28 → 1',
      '08:01 reminders-2026-12-28 → 2',
      '09:00 task-gym-2026-12-28 → 3',
      '12:30 task-call-2026-12-28 → 4',
      '17:00 rem-milk → 5',
      '20:00 evening-2026-12-28 → 6',
      '22:00 plan-tomorrow-2026-12-29 → 7',
    ]);
  });

  it('starts from what’s still due once the app has been opened', () => {
    // Opened at 09:10: good morning has been seen, the gym still waits.
    const s = state({ tasks: [plan('gym', '09:00'), plan('call', '12:30')] });
    expect(numbers(s, at('09:10'), at('12:30'))).toEqual(['12:30 task-call-2026-12-28 → 2']);
    // Ticked, or closed with ✕: it no longer counts.
    for (const over of [{ completedDates: [DAY] }, { alertClosedAt: ms('09:10') }]) {
      const seen = state({ tasks: [plan('gym', '09:00', over), plan('call', '12:30')] });
      expect(numbers(seen, at('09:10'), at('12:30'))).toEqual(['12:30 task-call-2026-12-28 → 1']);
    }
  });

  it('counts a plan once, however often Relentless comes back to it', () => {
    const s = state({ tasks: [plan('gym', '10:30')] }, { tone: 'savage', morningPlanOn: false });
    expect(numbers(s, at('10:00'), at('11:30'))).toEqual(['10:30 task-gym-2026-12-28 → 1', '10:40 task-gym-2026-12-28-chase-10 → 1', '11:00 task-gym-2026-12-28-chase-30 → 1']);
  });

  it('is the same for notifications that come in together, whichever is last', () => {
    const s = state({ tasks: [plan('a', '08:00'), plan('b', '08:00')] });
    expect(planNotifications(s, at('07:00')).filter((n) => n.date.getTime() === ms('08:00')).map((n) => n.badge)).toEqual([3, 3, 3]);
  });

  it('never runs up: what only wanted to be read stops counting after a day', () => {
    const daily = plan('walk', '18:00', { repeat: 'daily' });
    const all = planNotifications(state({ tasks: [daily] }), at('07:00'));
    expect(all.length).toBeGreaterThan(20);
    for (const n of all) {
      expect(n.badge).toBeGreaterThanOrEqual(1);
      expect(n.badge).toBeLessThanOrEqual(4);
    }
  });

  it('keeps counting what came in unseen when a notification’s own button is used', () => {
    // "Good morning" at 8 and the gym at 9 came in. The gym was put off for 10 minutes from the Lock Screen, without opening the app.
    const s = state({ tasks: [plan('gym', '09:00', { snoozedUntil: ms('09:15') })] });
    const unread = [{ about: `plan-${DAY}`, at: ms('08:00') }];
    expect(badgeAt(s, at('09:05'), unread)).toBe(1);
    expect(numbers(s, at('09:05'), at('10:00'), unread)).toEqual(['09:15 snooze-gym → 2']);
  });

  it('tells you about tomorrow’s plan once, not all day tomorrow before it’s time', () => {
    // A day-before reminder: it comes in today, about tomorrow.
    const s = state({ tasks: [plan('exam', '15:00', { date: NEXT, reminder: 1440 })] }, { morningPlanOn: false, planTomorrowOn: true });
    expect(numbers(s, at('14:00'), at('15:00'))).toEqual(['15:00 task-exam-2026-12-29 → 1']);
    expect(badgeAt(s, at('16:00'), [])).toBe(0);
  });
});
