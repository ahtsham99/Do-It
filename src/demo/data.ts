/* eslint-disable */
// @ts-nocheck
/* TEST BUILD ONLY, never merged: made-up plans, habits, goals and countdowns for the App Store pictures. */
import { arg } from './boot';

const DAY = 864e5;
const pad = (n) => String(n).padStart(2, '0');
const key = (ms) => {
  const x = new Date(ms);
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export function make(o = {}) {
  const now = Date.now();
  const day = (d) => key(now + d * DAY);
  const m = (id, ago = 5 * DAY) => ({ id, createdAt: now - ago, updatedAt: now - ago });
  const T = (id, title, time, duration, icon, color, x = {}) => ({ ...m(id), title, icon, date: day(x.d ?? 0), time, duration: duration ?? null, color: color ?? null, reminder: x.reminder === undefined ? 0 : x.reminder, repeat: 'none', completedDates: x.done ? [day(x.d ?? 0)] : [] });
  const hist = (n, miss = []) => Array.from({ length: n }, (_, k) => k + 1).filter((k) => !miss.includes(k)).map((k) => day(-k));
  const H = (i, name, icon, color, h, x = {}) => ({ ...m('h' + i, 90 * DAY), order: i, name, icon, color, frequency: 'daily', timesPerWeek: 1, history: [...(x.today ? [day(0)] : []), ...h] });
  const G = (i, title, icon, color, x = {}) => ({ ...m('g' + i, 40 * DAY), order: i, title, icon, color, kind: 'steps', steps: [], folderId: 'gf_main', targetDate: null, ...x });
  const S = (id, title, done) => ({ id, title, doneAt: done ? now - 3 * DAY : null });
  const C = (i, title, icon, color, d, x = {}) => ({ ...m('c' + i, 20 * DAY), title, icon, color, date: day(d), time: null, category: 'other', repeat: 'none', alert: null, ...x });
  const R = (id, title, x = {}) => ({ ...m(id), listId: 'list_inbox', title, done: false, remindAt: null, ...x });
  const streak = o.streak ?? 23;
  const days = Array.from({ length: streak }, (_, k) => day(-(k + 1)));
  const done = o.done ?? ['t1'];
  const ticked = o.ticked ?? ['h1', 'h3'];
  const plans = [
    ['t1', 'Gym', '07:00', 60, '🏋️', '#30A46C'],
    ['t2', 'Finish the pitch deck', '10:00', 90, '💻', '#3E63DD'],
    ['t3', 'Lunch with Maya', '12:30', 60, '🍜', '#F76B15'],
    ['t4', 'Call the dentist', '15:00', 15, '🦷', '#12A594'],
    ['t5', 'Cook something new', '18:30', 45, '🍳', '#F5B82E'],
    ['t6', 'Read 20 pages', '21:00', 30, '📖', '#E8577E'],
  ].filter((p) => !(o.without ?? []).includes(p[0]));
  const habits = [
    ['h1', 'Drink water', '💧', '#0090FF', hist(23)],
    ['h2', 'Read 20 pages', '📖', '#F76B15', hist(41, [30])],
    ['h3', 'Workout', '🏋️', '#30A46C', hist(12)],
    ['h4', 'Meditate', '🧘', '#12A594', hist(18, [15])],
    ['h5', 'Walk 8,000 steps', '🚶', '#F5B82E', hist(9)],
    ['h6', 'Sleep by 11', '😴', '#3E63DD', hist(16, [7])],
    ['h7', 'Journal', '📓', '#E8577E', hist(8)],
  ];
  return {
    schemaVersion: 14,
    tasks: plans.map(([id, title, time, len, icon, color]) => T(id, title, time, len, icon, color, { done: done.includes(id) })),
    habits: habits.map(([id, name, icon, color, h], i) => ({ ...H(i + 1, name, icon, color, h, { today: ticked.includes(id) }), id })),
    goals: [
      G(1, 'Run a half marathon', '🏃', '#30A46C', { targetDate: day(74), steps: [S('a', 'Run 5K without stopping', 1), S('b', 'Run 10K', 1), S('c', 'Run 15K', 1), S('d', 'Run 18K', 0), S('e', 'Race day', 0)] }),
      G(2, 'Read 24 books', '📚', '#F76B15', { kind: 'number', target: 24, current: 17, unit: 'books' }),
      G(3, 'Launch my online shop', '🛍️', '#3E63DD', { targetDate: day(38), steps: [S('a', 'Pick the name', 1), S('b', 'Take product photos', 1), S('c', 'Write the pages', 0), S('d', 'Open for orders', 0)] }),
      G(4, 'Learn Spanish', '💬', '#E8577E', { kind: 'number', target: 100, current: 42, unit: 'lessons' }),
      G(5, 'Save for a new flat', '🏡', '#F5B82E', { kind: 'number', target: 5000, current: 3200, unit: '£' }),
    ],
    goalFolders: [{ id: 'gf_main', name: 'Goals', order: 0, createdAt: 0, updatedAt: 0 }],
    countdowns: [
      C(1, 'Final exam', '📚', '#3E63DD', 12),
      C(2, 'Lisbon', '✈️', '#F76B15', 23, { subtitle: 'Four days of sun' }),
      C(3, 'Mum’s birthday', '🎂', '#E8577E', 41, { repeat: 'yearly' }),
      C(4, 'Half marathon', '🏅', '#30A46C', 74),
      C(5, 'Summer holiday', '🏝️', '#0090FF', 172),
    ],
    lists: [
      { id: 'list_inbox', name: 'Reminders', icon: '🔔', createdAt: 0, updatedAt: 0 },
      { id: 'list_groceries', name: 'Groceries', icon: '🛒', createdAt: 0, updatedAt: 0, type: 'groceries' },
    ],
    reminders: [
      R('r2', 'Pick up the parcel', { remindAt: now + 5 * 36e5 }),
      R('r1', 'Renew passport', { remindAt: now + 2 * DAY + 2 * 36e5, flagged: true }),
      R('r4', 'Book train tickets', { remindAt: now + DAY }),
      R('r3', 'Water the plants'),
      R('g1', 'Oat milk', { listId: 'list_groceries' }),
      R('g2', 'Eggs', { listId: 'list_groceries' }),
      R('g3', 'Bananas', { listId: 'list_groceries' }),
      R('g4', 'Pasta', { listId: 'list_groceries' }),
    ],
    notes: [],
    sessions: [0, 1].map((i) => ({ ...m('s' + i), mode: 'focus', label: '', plannedMin: 25, minutes: 25, completed: true, day: day(0) })),
    timer: undefined,
    stats: { activeDays: days, plannedDays: days, bestStreak: Math.max(streak, o.best ?? 31), promiseDay: days[days.length - 1] ?? null, celebratedDay: null, summitShownAt: null },
    settings: {
      onboarded: true, theme: 'light', name: 'Sam', use24h: false, tourDone: true, tourSeen: true, language: 'en', notificationsEnabled: true, weekStartsOn: 1,
      nightColor: 'forest', nightBackground: 'black', dayBackground: 'paper', displayFont: 'inter', textFont: 'inter', logoFont: 'inter', planTomorrowOn: true, planTomorrowTime: '21:30',
      display: { layout: 'day', showCompleted: true, showFreeTime: true, showHabits: true, showStats: true, showGoals: true, showWeek: false },
      ...(o.settings || {}),
    },
  };
}

const parse = (s) => {
  try {
    return JSON.parse(s);
  } catch {
    return {};
  }
};
let first = null;
/** What the app finds when it starts. Nothing is kept from one start to the next. */
const mem = new Map();
export const memory = {
  getItem: async (k) => {
    if (mem.has(k)) return mem.get(k);
    first ??= make(parse(String(arg('o', '{}'))));
    const v = first[k.replace(/^doit:/, '')];
    return v === undefined ? null : JSON.stringify(v);
  },
  setItem: async (k, v) => void mem.set(k, v),
  removeItem: async (k) => void mem.delete(k),
  getAllKeys: async () => [...mem.keys()],
};
