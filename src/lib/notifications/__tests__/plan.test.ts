import { describe, expect, it } from '@jest/globals';

import { toKey } from '@/lib/dates';
import { DEFAULT_LISTS, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type ReminderItem, type Task } from '@/store/types';

import { CHASE_STEPS, planNotifications, planTomorrowFor, WAKE_STEPS } from '../plan';

const state = (over: Partial<AppState> = {}): AppState => ({
  hydrated: true,
  tasks: [],
  habits: [],
  goalFolders: [],
  countdowns: [],
  settings: { ...DEFAULT_SETTINGS, onboarded: true },
  stats: DEFAULT_STATS,
  timer: DEFAULT_TIMER,
  sessions: [],
  goals: [],
  lists: DEFAULT_LISTS,
  reminders: [],
  notes: [],
  ...over,
});

describe('planNotifications', () => {
  it('only plans notifications in the future, in time order', () => {
    const now = new Date();
    const plan = planNotifications(state(), now);
    expect(plan.length).toBeGreaterThan(0);
    for (const n of plan) expect(n.date.getTime()).toBeGreaterThan(now.getTime());
    const times = plan.map((n) => n.date.getTime());
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });

  it('never goes over the iOS limit of 64 pending notifications', () => {
    const now = Date.now();
    const reminders: ReminderItem[] = Array.from({ length: 200 }, (_, i) => ({
      id: `r${i}`,
      createdAt: now,
      updatedAt: now,
      listId: DEFAULT_LISTS[0].id,
      title: `Reminder ${i}`,
      done: false,
      remindAt: now + (i + 1) * 3_600_000,
    }));
    expect(planNotifications(state({ reminders })).length).toBeLessThanOrEqual(64);
  });

  it('skips reminders that are done or deleted', () => {
    const now = Date.now();
    const base = { createdAt: now, updatedAt: now, listId: DEFAULT_LISTS[0].id, title: 'Call', remindAt: now + 3_600_000 };
    const plan = planNotifications(
      state({
        reminders: [
          { ...base, id: 'done', done: true },
          { ...base, id: 'gone', done: false, deletedAt: now },
        ],
      }),
    );
    expect(plan.some((n) => n.id.includes('done') || n.id.includes('gone'))).toBe(false);
  });

  describe('Relentless follow-ups', () => {
    // 10:00 local today, so a 10:30 task is in the future and a 06:00 task is early morning.
    const at = (h: number, m = 0) => {
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    };
    const task = (over: Partial<Task> = {}): Task => ({
      id: 'gym',
      createdAt: 0,
      updatedAt: 0,
      title: 'Gym',
      date: toKey(new Date()),
      time: '10:30',
      reminder: 0,
      repeat: 'none',
      completedDates: [],
      ...over,
    });
    const savage = (tasks: Task[]) => state({ tasks, settings: { ...DEFAULT_SETTINGS, onboarded: true, tone: 'savage' } });
    const chases = (plan: ReturnType<typeof planNotifications>, id = 'gym') => plan.filter((n) => n.id.startsWith(`task-${id}-`) && n.id.includes('-chase-'));

    it('keeps pinging an ignored task, marked urgent with Done/Snooze target', () => {
      const plan = planNotifications(savage([task()]), at(10));
      const first = plan.find((n) => n.id === `task-gym-${toKey(new Date())}`);
      expect(first?.urgent).toBe(true);
      expect(first?.target).toEqual({ kind: 'task', id: 'gym', day: toKey(new Date()) });
      expect(chases(plan).map((n) => n.date.getTime())).toEqual(CHASE_STEPS.map((m) => at(10, 30).getTime() + m * 60_000));
    });

    it('still chases after the first ping has passed', () => {
      const plan = planNotifications(savage([task()]), at(10, 42));
      expect(chases(plan).length).toBe(CHASE_STEPS.filter((m) => m > 12).length);
    });

    it('uses wake-up mode for early tasks', () => {
      const plan = planNotifications(savage([task({ time: '06:00' })]), at(5, 50));
      expect(chases(plan).length).toBe(WAKE_STEPS.length);
    });

    it('stops once done, and never chases in calmer tones', () => {
      const day = toKey(new Date());
      expect(chases(planNotifications(savage([task({ completedDates: [day] })]), at(10)))).toHaveLength(0);
      const calm = planNotifications(state({ tasks: [task()] }), at(10));
      expect(chases(calm)).toHaveLength(0);
      expect(calm.some((n) => n.urgent)).toBe(false);
    });
  });

  it('reminds a task that repeats on chosen days only on those days', () => {
    const now = new Date();
    now.setHours(0, 1, 0, 0);
    const today = toKey(now);
    const wd = now.getDay();
    const picked = [wd, (wd + 2) % 7];
    const task: Task = { id: 'gym', title: 'Gym', date: today, time: '18:00', reminder: 0, repeat: 'days', repeatDays: picked, completedDates: [], createdAt: 0, updatedAt: 0 };
    const days = planNotifications(state({ tasks: [task] }), now)
      .filter((n) => n.id.startsWith('task-gym-') && !n.id.includes('chase'))
      .map((n) => n.date.getDay());
    expect(days.length).toBe(4); // two a week over the next 14 days
    for (const d of days) expect(picked).toContain(d);
  });

  describe('plan your day for tomorrow', () => {
    const morningOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 9, 0);
    const now = morningOf(new Date());
    const today = toKey(now);

    it('nudges each night at the chosen time, about the next day, with a picture', () => {
      const plan = planNotifications(state({ settings: { ...DEFAULT_SETTINGS, onboarded: true, planTomorrowTime: '22:15' } }), now);
      const nightly = plan.filter((n) => n.id.startsWith('plan-tomorrow-'));
      expect(nightly.length).toBe(7);
      const first = nightly[0];
      expect(first.date.getHours()).toBe(22);
      expect(first.date.getMinutes()).toBe(15);
      expect(toKey(first.date)).toBe(today);
      expect(first.day).toBe(planTomorrowFor(today, '22:15'));
      expect(first.day).not.toBe(today);
      expect(first.image).toBe('planTomorrow');
      expect(first.title).toMatch(/tomorrow/i);
    });

    it('after midnight still means the day that is starting', () => {
      expect(planTomorrowFor('2026-12-08', '00:30')).toBe('2026-12-08');
      expect(planTomorrowFor('2026-12-08', '23:00')).toBe('2026-12-09');
    });

    it('can be turned off, and so can the morning prompt', () => {
      const plan = planNotifications(state({ settings: { ...DEFAULT_SETTINGS, onboarded: true, planTomorrowOn: false, morningPlanOn: false } }), now);
      expect(plan.some((n) => n.id.startsWith('plan-tomorrow-'))).toBe(false);
      expect(plan.some((n) => /^plan-\d/.test(n.id))).toBe(false);
    });

    it('replaces the quiet evening review so the night is not double-nudged', () => {
      const on = planNotifications(state(), now);
      expect(on.some((n) => n.id.startsWith('evening-'))).toBe(false);
      const off = planNotifications(state({ settings: { ...DEFAULT_SETTINGS, onboarded: true, planTomorrowOn: false } }), now);
      expect(off.some((n) => n.id.startsWith('evening-'))).toBe(true);
    });
  });

  describe('morning briefing', () => {
    const at = new Date();
    const now = new Date(at.getFullYear(), at.getMonth(), at.getDate(), 6, 0);
    const today = toKey(now);
    const task = (id: string, title: string, time?: string): Task =>
      ({ id, title, date: today, time, repeat: 'none', completedDates: [], reminder: null, createdAt: 0, updatedAt: 0 }) as unknown as Task;

    it('greets by name and lists today’s plans, with a picture, opening Today', () => {
      const plan = planNotifications(
        state({ tasks: [task('a', 'Gym', '07:00'), task('b', 'Read')], settings: { ...DEFAULT_SETTINGS, onboarded: true, name: 'Sham', dailyPromptTime: '08:00' } }),
        now,
      );
      const brief = plan.find((n) => n.id === `plan-${today}`)!;
      expect(brief.title).toContain('Good morning, Sham');
      expect(brief.body).toContain('Gym');
      expect(brief.body).toContain('Read');
      expect(brief.image).toBe('planToday');
      expect(brief.day).toBe(today);
    });

    it('sends reminders due today as their own smaller note', () => {
      const remindAt = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 15, 0).getTime();
      const plan = planNotifications(
        state({ reminders: [{ id: 'r', createdAt: 0, updatedAt: 0, listId: DEFAULT_LISTS[0].id, title: 'Call mum', done: false, remindAt }] }),
        now,
      );
      const rem = plan.find((n) => n.id === `reminders-${today}`)!;
      expect(rem.body).toContain('Call mum');
      expect(rem.image).toBeUndefined();
      expect(plan.find((n) => n.id === `plan-${today}`)?.body ?? '').not.toContain('Call mum');
    });
  });
});
