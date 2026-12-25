/* TEST BUILD ONLY, never merged: made-up plans, habits, goals and countdowns for looking at the app on a simulator. */
const DAY = 864e5;
const NOW = Date.now();
const key = (d: number) => {
  const x = new Date(NOW + d * DAY);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const G = (e: string) => '3d:' + e;
const T = (i: number, title: string, icon: string | null, time: string | null, duration: number | null, color: string | null, extra: object = {}) => ({
  id: 't' + i, createdAt: NOW - 5e8 + i, updatedAt: NOW - i * 6e4, title, icon, date: key(0), time, duration, color, reminder: null, repeat: 'none', completedDates: [], ...extra,
});
const H = (i: number, name: string, icon: string, color: string, n: number, extra: object = {}) => ({
  id: 'h' + i, createdAt: NOW - 4e9, updatedAt: NOW - 1e9 - i * 6e4, order: i, name, icon, color, frequency: 'daily', timesPerWeek: 1, history: Array.from({ length: n }, (_, k) => key(-k - 1)), ...extra,
});
const GO = (i: number, title: string, icon: string, color: string, extra: object) => ({ id: 'g' + i, createdAt: NOW - 4e9, updatedAt: NOW - 2e9 - i * 6e4, order: i, title, icon, color, kind: 'steps', steps: [], folderId: 'gf_main', targetDate: null, ...extra });
const C = (i: number, title: string, icon: string, color: string, d: number) => ({ id: 'c' + i, createdAt: NOW - 3e9, updatedAt: NOW - 3e9 - i, title, date: key(d), category: 'Events', icon, color, repeat: 'none', alert: null });

const DATA: Record<string, unknown> = {
  schemaVersion: 13,
  tasks: [
    T(1, 'Gym with Sara', G('🏋️'), '07:00', 60, '#30A46C', { completedDates: [key(0)] }),
    T(2, 'Team meeting', G('🤝'), '09:30', 90, '#3E63DD'),
    T(3, 'Lunch with Mum', '🥗', '12:30', 60, '#F76B15'),
    T(4, 'Study for the exam', G('📚'), '14:00', 120, null),
    T(5, 'Call the dentist', 'call-outline', '16:30', null, null),
    T(6, 'Groceries', G('🛒'), null, null, null),
    T(7, 'Book flights', '✈️', null, null, null),
    T(8, 'Pick up parcel', null, '18:00', null, null),
  ],
  habits: [
    H(1, 'Drink water', G('💧'), '#3E63DD', 12, { perDay: 8, counts: { [key(0)]: 3 } }),
    H(2, 'Read 20 pages', G('📖'), '#F76B15', 9),
    H(3, 'Meditate', '🧘', '#30A46C', 23),
    H(4, 'Workout', 'barbell-outline', '#E8577E', 5),
  ],
  goals: [
    GO(1, 'Run a half marathon', G('🏃'), '#30A46C', { steps: [{ id: 's1', title: 'Run 5 km', doneAt: NOW - 1e8 }, { id: 's2', title: 'Run 10 km', doneAt: null }], targetDate: key(96) }),
    GO(2, 'Save for a new flat', G('🏡'), '#F5B82E', { kind: 'number', target: 5000, current: 3200, unit: '£' }),
  ],
  countdowns: [C(1, 'Trip to Rome', G('✈️'), '#3E63DD', 12), C(2, 'Birthday', G('🎂'), '#E8577E', 23), C(3, 'Graduation', '🎓', '#F5B82E', 41)],
  lists: [{ id: 'list_inbox', name: 'Reminders', icon: G('🔔'), createdAt: 0, updatedAt: 0 }, { id: 'list_groceries', name: 'Groceries', icon: G('🛒'), createdAt: 0, updatedAt: 0 }],
  settings: { onboarded: true, theme: 'dark', plan: 'premium', name: 'Sam', tourDone: true, tourSeen: true },
};

export const sample = (k: string) => {
  const v = DATA[k.replace(/^doit:/, '')];
  return v === undefined ? null : JSON.stringify(v);
};
