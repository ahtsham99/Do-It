import { describe, expect, it } from '@jest/globals';

import { addDays, todayKey } from '@/lib/dates';
import { glossy } from '@/lib/glossyIcons';
import { DEFAULT_LISTS, type Habit, type ReminderItem, DEFAULT_SETTINGS, DEFAULT_STATS, DEFAULT_TIMER, type AppState, type Note, type Task } from '@/store/types';

import { isQuickNoteUrl } from '@/features/notes/logic';

import { addPlanWidgetProps, collectActions, countdownWidgetProps, focusTimeline, habitsWidgetProps, iconsOnWidgets, notesWidgetProps, remindersWidgetProps, streakWidgetProps, widgetPropsFor, widgetTimeline } from '../plan';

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

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  createdAt: 0,
  updatedAt: 0,
  title: `Task ${id}`,
  date: todayKey(),
  time: null,
  reminder: null,
  repeat: 'none',
  completedDates: [],
  ...over,
});

describe('widget plan', () => {
  it('lists open plans in Today order (untimed first), then what is done', () => {
    const today = todayKey();
    const s = state({
      tasks: [
        task('a', { time: '18:00' }),
        task('b', { time: '08:00' }),
        task('c', { completedDates: [today] }),
        task('d'),
        task('e'),
        task('gone', { deletedAt: 1 }),
      ],
    });
    const p = widgetPropsFor(s, today, true);
    expect(p.left).toBe(4);
    expect(p.items.map((i) => i.title)).toEqual(['Task d', 'Task e', 'Task b', 'Task a', 'Task c']);
    expect(p.items.map((i) => i.done)).toEqual([false, false, false, false, true]);
    expect(p.headlines[p.left]).toMatch(/4/);
    expect(p.moreLabel).toContain('{n}');
  });

  it('says so when nothing is planned', () => {
    const p = widgetPropsFor(state(), todayKey(), true);
    expect(p.left).toBe(0);
    expect(p.items).toEqual([]);
    expect(p.empty).not.toBe('');
  });

  it('turns over to tomorrow at midnight', () => {
    const today = todayKey();
    const s = state({ tasks: [task('t', { date: addDays(today, 1) })] });
    const [now, next] = widgetTimeline(s, today);
    expect(now.props.left).toBe(0);
    expect(next.props.left).toBe(1);
    expect(next.date.getHours()).toBe(0);
    expect(next.date.getTime()).toBeGreaterThan(now.date.getTime());
  });

  it('shows only plans on Today; habits are on the Habits widget, with their progress', () => {
    const today = todayKey();
    const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, createdAt: 0, updatedAt: 0, name: id, icon: '💧', color: '#000', frequency: 'daily', timesPerWeek: 7, history: [], ...over });
    const s = state({ tasks: [task('a')], habits: [habit('water', { perDay: 8, counts: { [today]: 3 } }), habit('read', { history: [today] }), habit('old', { archived: true })] });
    const p = widgetPropsFor(s, today, true);
    expect(p.items.map((i) => [i.k, i.id, i.done])).toEqual([['task', 'a', false]]);
    expect(p.left).toBe(1);
    const h = habitsWidgetProps(s, today, true);
    expect(h.items.map((i) => i.id)).toEqual(['water', 'read']);
    expect(h.items[0]).toMatchObject({ count: 3, target: 8, sub: '3/8' });
    expect(h.total).toBe(2);
  });

  it('gives plans and habits the icon picked for them, with its picture when there is one', () => {
    const today = todayKey();
    const cake = glossy('🎂');
    const habit: Habit = { id: 'h', createdAt: 0, updatedAt: 0, name: 'Bake', icon: cake, color: '#000', frequency: 'daily', timesPerWeek: 7, history: [] };
    const s = state({ tasks: [task('a', { icon: '🏋️' }), task('b', { icon: 'call-outline' }), task('c', { icon: cake }), task('d')], habits: [habit] });
    const art = { [cake]: 'file:///shared/1f382.webp' };
    expect(widgetPropsFor(s, today, true, art).items.map(({ icon, symbol, art }) => [icon, symbol, art])).toEqual([
      ['🏋️', '', ''],
      ['', 'phone', ''],
      ['🎂', '', art[cake]],
      ['', '', ''],
    ]);
    expect(habitsWidgetProps(s, today, true, art).items[0]).toMatchObject({ icon: '🎂', symbol: '', art: art[cake] });
    // Without the picture it's the emoji, never the saved code.
    expect(habitsWidgetProps(s, today, true).items[0]).toMatchObject({ icon: '🎂', symbol: '', art: '' });
  });

  it('knows which icons the widgets may need today or tomorrow, once each', () => {
    const today = todayKey();
    const habit = (id: string, over: Partial<Habit> = {}): Habit => ({ id, createdAt: 0, updatedAt: 0, name: id, icon: '💧', color: '#000', frequency: 'daily', timesPerWeek: 7, history: [], ...over });
    const cd = (id: string, icon: string, deletedAt?: number) => ({ id, createdAt: 0, updatedAt: 0, title: id, date: addDays(today, 3), category: 'Events', icon, color: '#000', deletedAt });
    const s = state({
      tasks: [task('a', { icon: '🏋️' }), task('b', { date: addDays(today, 1), icon: '📞' }), task('c', { date: addDays(today, 2), icon: '🛒' }), task('d', { icon: '🧹', deletedAt: 1 }), task('e')],
      habits: [habit('water'), habit('old', { icon: '📖', archived: true })],
      countdowns: [cd('trip', '🏋️'), cd('gone', '🎂', 1)],
    });
    expect(iconsOnWidgets(s, today)).toEqual(['🏋️', '📞', '💧']);
  });

  it('lists open reminders, soonest first', () => {
    const r = (id: string, over: Partial<ReminderItem> = {}): ReminderItem => ({ id, createdAt: 1, updatedAt: 1, listId: 'x', title: id, done: false, ...over });
    const s = state({ reminders: [r('later', { remindAt: Date.now() + 9e6 }), r('none'), r('soon', { remindAt: Date.now() + 1e6 }), r('done', { done: true }), r('gone', { deletedAt: 5 })] });
    const p = remindersWidgetProps(s, todayKey());
    expect(p.items.map((i) => i.id)).toEqual(['soon', 'later', 'none']);
    expect(p.open).toBe(3);
  });

  it('Add a plan (Lock Screen) counts open plans only and names the next timed one', () => {
    const today = todayKey();
    const s = state({
      tasks: [task('a', { time: '18:00', title: 'Gym' }), task('b', { time: '08:00', completedDates: [today] }), task('c', { title: 'Read' })],
      habits: [{ id: 'h', createdAt: 0, updatedAt: 0, name: 'Water', icon: '💧', color: '#000', frequency: 'daily', timesPerWeek: 7, history: [] } as Habit],
    });
    const p = addPlanWidgetProps(s, today);
    expect(p.left).toBe(2);
    expect(p.line).toMatch(/2/);
    expect(p.next).toMatch(/Gym$/);
    expect(p.label).toBeTruthy();
    expect(addPlanWidgetProps(state(), today)).toMatchObject({ left: 0, next: '' });
  });

  it('Reminders has a "New reminder" label for the Lock Screen', () => {
    expect(remindersWidgetProps(state(), todayKey()).newLabel).toBeTruthy();
  });

  it('shows the next countdowns only', () => {
    const today = todayKey();
    const c = (id: string, date: string) => ({ id, createdAt: 0, updatedAt: 0, title: id, date, category: 'Events', icon: '✨', color: '#000' });
    const s = state({ countdowns: [c('past', addDays(today, -1)), c('far', addDays(today, 30)), c('now', today), c('soon', addDays(today, 2))] });
    const p = countdownWidgetProps(s, today);
    expect(p.items.map((i) => i.title)).toEqual(['now', 'soon', 'far']);
    expect(p.items[1].big).toBe('2');
  });

  it('shows a running focus timer, then the start buttons when it ends', () => {
    const now = new Date();
    const s = state({ timer: { ...DEFAULT_TIMER, status: 'running', endsAt: now.getTime() + 60_000, startedAt: now.getTime(), durationSec: 60 } });
    const [a, b] = focusTimeline(s, now);
    expect(a.props.status).toBe('running');
    expect(b.props.status).toBe('idle');
    expect(b.date.getTime()).toBe(now.getTime() + 60_000);
    expect(focusTimeline(state(), now)).toHaveLength(1);
  });

  it('collects queued taps from every widget, oldest first, ignoring junk', () => {
    const a = { k: 'task', id: 't', day: '2026-01-01', done: true, count: 1, at: 5 };
    const b = { k: 'habit', id: 'h', day: '2026-01-01', done: false, count: 2, at: 2 };
    const got = collectActions([[{ props: { queue: [a] } }, { props: null }], [{ props: { queue: [b, { k: 'bad' }, null] } }], []]);
    expect(got).toEqual([b, a]);
  });

  it('shows the streak, the best one, and this week', () => {
    const today = todayKey();
    const s = state({ stats: { ...DEFAULT_STATS, activeDays: [addDays(today, -2), addDays(today, -1)], bestStreak: 5 } });
    const p = streakWidgetProps(s, today, true);
    expect(p.streak).toBe(2);
    expect(p.best).toMatch(/5/);
    expect(p.week).toHaveLength(7);
    expect(p.week.filter((d) => d.today)).toEqual([expect.objectContaining({ state: -1 })]);
    const tomorrow = streakWidgetProps(s, addDays(today, 1), false);
    // At midnight the streak is still alive until the new day is missed.
    expect(tomorrow.streak).toBe(2);
  });

  it('lists notes for the Notes widget: pinned first, then the latest, skipping empty and deleted ones', () => {
    const note = (id: string, over: Partial<Note> = {}): Note => ({ id, createdAt: 1, updatedAt: 1, editedAt: 1, title: '', lines: [], ...over });
    const s = state({
      notes: [
        note('old', { title: 'Old idea', editedAt: 1 }),
        note('new', { lines: [{ id: 'l', kind: 'text', text: 'App for plants\nmore' }], editedAt: 5 }),
        note('pin', { title: 'Shopping', pinned: true, lines: [{ id: 'a', kind: 'check', text: 'Milk', done: true }, { id: 'b', kind: 'check', text: 'Eggs', done: false }] }),
        note('blank', { editedAt: 9 }),
        note('gone', { title: 'Gone', deletedAt: 3, editedAt: 9 }),
      ],
    });
    const p = notesWidgetProps(s);
    expect(p.notes.map((n) => n.title)).toEqual(['Shopping', 'App for plants', 'Old idea']);
    expect(p.notes[0]).toMatchObject({ id: 'pin', pinned: true, sub: '1/2' });
    expect(p.count).toBe(3);
    expect(p.newLabel).toBeTruthy();
  });

  it('knows the "New idea" link', () => {
    expect(isQuickNoteUrl('doit:///note?quick=1')).toBe(true);
    expect(isQuickNoteUrl('exp+doit://expo-development-client/note?quick=1')).toBe(true);
    expect(isQuickNoteUrl('doit:///note?id=n_1')).toBe(false);
    expect(isQuickNoteUrl('doit:///reminder?quick=1')).toBe(false);
    expect(isQuickNoteUrl(null)).toBe(false);
  });
});
