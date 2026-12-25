/* TEST BUILD ONLY, never merged: skips setup and adds a few made-up plans, for looking at the clock setting on a simulator. */
const NOW = Date.now();
const x = new Date(NOW);
const today = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
const T = (i: number, title: string, time: string | null, duration: number | null) => ({
  id: 't' + i, createdAt: NOW - 5e8 + i, updatedAt: NOW - i * 6e4, title, date: today, time, duration, color: null, reminder: null, repeat: 'none', completedDates: [],
});

const DATA: Record<string, unknown> = {
  schemaVersion: 12,
  tasks: [T(1, 'Gym', '07:00', 60), T(2, 'Lunch with Mum', '12:30', 60), T(3, 'Evening walk', '20:15', 30)],
  settings: { onboarded: true, theme: 'dark', name: 'Sam', use24h: false },
};

export const sample = (k: string) => {
  const v = DATA[k.replace(/^doit:/, '')];
  return v === undefined ? null : JSON.stringify(v);
};
