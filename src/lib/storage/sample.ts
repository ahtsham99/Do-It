/* eslint-disable */
// @ts-nocheck
/* TEST BUILD ONLY, never merged: skips setup and fills the app with made-up plans, for looking at it on a simulator. */
import { Settings } from 'react-native';

const arg = (k, d) => Settings.get(k) ?? d;
const DAY = 864e5, MIN = 6e4;
const now = Date.now();
const pad = (n) => String(n).padStart(2, '0');
const key = (ms) => { const x = new Date(ms); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const clock = (ms) => { const x = new Date(ms); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
const m = (id, ago = 5 * DAY) => ({ id, createdAt: now - ago, updatedAt: now - ago });
const T = (id, title, at, icon = null) => ({ ...m(id), title, icon, date: key(now), time: clock(at), duration: null, color: null, reminder: 0, repeat: 'none', completedDates: [] });
const H = (i, name, icon, color, n = 9) => ({ ...m('h' + i, 40 * DAY), order: i, name, icon, color, frequency: 'daily', timesPerWeek: 1, history: Array.from({ length: n }, (_, k) => key(now - (k + 1) * DAY)) });
const G = (i, title, icon, color, extra = {}) => ({ ...m('g' + i, 40 * DAY), order: i, title, icon, color, kind: 'steps', steps: [{ id: 's1', title: 'First step', doneAt: null }], folderId: 'gf_main', targetDate: null, ...extra });
/** -due 1: how many are due. -soon 4: one more that many minutes from now. -look light. */
const due = Number(arg('due', 1)), soon = Number(arg('soon', 0));
const hour = new Date(now - 45 * MIN); hour.setMinutes(0, 0, 0);
const days = Array.from({ length: 12 }, (_, k) => key(now - (k + 1) * DAY));
const data = {
  schemaVersion: 14,
  tasks: [
    ...[T('t1', 'Clear inbox to zero', hour.getTime()), T('t2', 'Call the dentist', now - 20 * MIN), T('t3', 'Study for the exam', now - 5 * MIN)].slice(0, due),
    ...(soon ? [T('t4', 'Go for a run', now + soon * MIN)] : []),
  ],
  habits: [H(1, 'Drink water', '💧', '#3E63DD'), H(2, 'Read 20 pages', '📖', '#F76B15', 12), H(3, 'Meditate', '🧘', '#30A46C', 4), H(4, 'Walk', '🚶', '#E8577E'), H(5, 'Stretch', '🤸', '#30A46C'), H(6, 'Journal', '📓', '#F5B82E'), H(7, 'Sleep by 11', '😴', '#3E63DD'), H(8, 'No sugar', '🍎', '#E8577E')].slice(0, Number(arg('habits', 8))),
  goals: [G(1, 'Run a half marathon', '🏃', '#30A46C', { targetDate: key(now + 96 * DAY) }), G(2, 'Save for a new flat', '🏡', '#F5B82E', { kind: 'number', target: 5000, current: 3200, unit: '£' })],
  countdowns: [],
  lists: [{ id: 'list_inbox', name: 'Reminders', icon: '🔔', createdAt: 0, updatedAt: 0 }, { id: 'list_groceries', name: 'Groceries', icon: '🛒', createdAt: 0, updatedAt: 0, type: 'groceries' }],
  reminders: [{ ...m('r1'), listId: 'list_inbox', title: 'Renew passport', done: false, remindAt: now + 2 * DAY }, { ...m('r2'), listId: 'list_inbox', title: 'Water the plants', done: false, remindAt: null }],
  notes: [], sessions: [],
  stats: { activeDays: days, plannedDays: days, bestStreak: 12, promiseDay: key(now - 40 * DAY) },
  settings: { onboarded: true, theme: arg('look', 'dark'), plan: 'premium', name: 'Sam', use24h: true, tourDone: true, tourSeen: true, language: 'system', notificationsEnabled: true, nightColor: 'custom', customColor: '#249edb', nightBackground: 'black', display: { layout: 'day', showCompleted: true, showFreeTime: true, showHabits: true, showStats: true, showGoals: true, showWeek: false } },
};
export const sample = (k: string): string | null => { const v = data[k.replace(/^doit:/, '')]; return v === undefined ? null : JSON.stringify(v); };
