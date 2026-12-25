/* eslint-disable */
// @ts-nocheck
/* TEST BUILD ONLY, never merged: skips setup and fills the app with made-up plans, for looking at it on a simulator. */
import { getLocales } from 'expo-localization';

const seed = (now, lang, extraSettings = {}) => {
  const DAY = 864e5;
  const key = (d) => { const x = new Date(now + d * DAY); return `${x.getUTCFullYear()}-${String(x.getUTCMonth() + 1).padStart(2, '0')}-${String(x.getUTCDate()).padStart(2, '0')}`; };
  const words = {
    en: ['Gym with Sara', 'Team meeting', 'Lunch with Mum', 'Study for the exam', 'Call the dentist', 'Groceries', 'Book flights', 'Drink water', 'Read 20 pages', 'Meditate', 'Run a half marathon', 'Save for a new flat', 'Run 5 km', 'Run 10 km', 'Trip to Rome', 'Birthday', 'Graduation', 'Reminders', 'Shopping', 'Milk', 'Call mum', 'Renew passport', 'Pancake recipe', 'Two eggs and a cup of flour', 'Eggs', 'Flour', 'Ideas', 'A walk every Sunday', 'Because my health matters', 'Seat 12A'],
    ar: ['النادي مع سارة', 'اجتماع الفريق', 'الغداء مع أمي', 'المذاكرة للامتحان', 'الاتصال بطبيب الأسنان', 'البقالة', 'حجز الرحلات', 'شرب الماء', 'قراءة 20 صفحة', 'التأمل', 'الجري نصف ماراثون', 'الادخار لشقة جديدة', 'الجري 5 كم', 'الجري 10 كم', 'رحلة إلى روما', 'عيد ميلاد', 'التخرج', 'التذكيرات', 'التسوق', 'حليب', 'الاتصال بأمي', 'تجديد جواز السفر', 'وصفة الفطائر', 'بيضتان وكوب من الدقيق', 'بيض', 'دقيق', 'أفكار', 'مشي كل يوم أحد', 'لأن صحتي تهمني', 'المقعد 12A'],
    ur: ['سارہ کے ساتھ جم', 'ٹیم میٹنگ', 'امی کے ساتھ کھانا', 'امتحان کی تیاری', 'ڈینٹسٹ کو کال', 'سودا سلف', 'ٹکٹ بک کرنا', 'پانی پینا', '20 صفحے پڑھنا', 'مراقبہ', 'ہاف میراتھن دوڑنا', 'نئے فلیٹ کے لیے بچت', '5 کلومیٹر دوڑ', '10 کلومیٹر دوڑ', 'روم کا سفر', 'سالگرہ', 'گریجویشن', 'یاددہانیاں', 'خریداری', 'دودھ', 'امی کو کال', 'پاسپورٹ کی تجدید', 'پین کیک کی ترکیب', 'دو انڈے اور ایک کپ آٹا', 'انڈے', 'آٹا', 'خیالات', 'ہر اتوار چہل قدمی', 'کیونکہ میری صحت اہم ہے', 'سیٹ 12A'],
  };
  const w = words[lang] || words.en;
  const m = (id, ago = 5e8) => ({ id, createdAt: now - ago, updatedAt: now - ago });
  const T = (i, title, icon, time, duration, color, extra = {}) => ({ ...m('t' + i), title, icon, date: key(0), time, duration, color, reminder: null, repeat: 'none', completedDates: [], ...extra });
  const H = (i, name, icon, color, n, extra = {}) => ({ ...m('h' + i, 4e9), order: i, name, icon, color, frequency: 'daily', timesPerWeek: 1, history: Array.from({ length: n }, (_, k) => key(-k - 1)), ...extra });
  const G = (i, title, icon, color, extra) => ({ ...m('g' + i, 4e9), order: i, title, icon, color, kind: 'steps', steps: [], folderId: 'gf_main', targetDate: null, ...extra });
  const C = (i, title, icon, color, d, extra = {}) => ({ ...m('c' + i, 3e9), title, date: key(d), category: 'Events', icon, color, repeat: 'none', alert: null, ...extra });
  const days = Array.from({ length: 40 }, (_, k) => key(-k));
  const data = {
    schemaVersion: 13,
    tasks: [
      T(1, w[0], '🏋️', '07:00', 60, '#30A46C', { completedDates: [key(0)] }), T(2, w[1], '🤝', '09:30', 90, '#3E63DD', { notes: w[29] }), T(3, w[2], '🥗', '12:30', 60, '#F76B15', { reminder: 10 }),
      T(4, w[3], '📚', '14:00', 120, null), T(5, w[4], 'call-outline', '16:30', null, null, { repeat: 'days', repeatDays: [1, 5] }), T(6, w[5], '🛒', null, null, null), T(7, w[6], '✈️', null, null, null),
      T(8, w[2], null, '10:00', 30, null, { date: key(-1), completedDates: [] }), T(9, w[1], null, '11:00', 45, '#E8577E', { date: key(1) }),
    ],
    habits: [H(1, w[7], '💧', '#3E63DD', 12, { perDay: 8, counts: { [key(0)]: 3 } }), H(2, w[8], '📖', '#F76B15', 9, { goalId: 'g1' }), H(3, w[9], '🧘', '#30A46C', 23), H(4, w[0], 'barbell-outline', '#E8577E', 3, { frequency: 'weekly', timesPerWeek: 3 })],
    goals: [G(1, w[10], '🏃', '#30A46C', { why: w[28], steps: [{ id: 's1', title: w[12], doneAt: now - 1e8 }, { id: 's2', title: w[13], doneAt: null }], targetDate: key(96) }), G(2, w[11], '🏡', '#F5B82E', { kind: 'number', target: 5000, current: 3200, unit: '£' })],
    countdowns: [C(1, w[14], '✈️', '#3E63DD', 12, { subtitle: w[29], time: '09:45', endDate: key(16) }), C(2, w[15], '🎂', '#E8577E', 23, { repeat: 'yearly' }), C(3, w[16], '🎓', '#F5B82E', 41), C(4, w[14], '🏖️', '#30A46C', -20)],
    lists: [{ id: 'list_inbox', name: w[17], icon: '🔔', createdAt: 0, updatedAt: 0 }, { id: 'list_groceries', name: w[18], icon: '🛒', createdAt: 0, updatedAt: 0, type: 'groceries' }],
    reminders: [
      { ...m('r1'), listId: 'list_inbox', title: w[20], done: false, remindAt: now + 5 * 36e5, flagged: true }, { ...m('r2'), listId: 'list_inbox', title: w[21], done: false, remindAt: now + 2 * DAY, notes: w[23] }, { ...m('r3'), listId: 'list_inbox', title: w[4], done: true, doneAt: now - 1e6 },
      { ...m('r4'), listId: 'list_groceries', title: w[19], done: false }, { ...m('r5'), listId: 'list_groceries', title: w[24], done: false },
    ],
    notes: [
      { ...m('n1'), title: w[22], editedAt: now - 1e7, pinned: true, color: '#F5B82E', lines: [{ id: 'l1', kind: 'text', text: w[23] }, { id: 'l2', kind: 'check', text: w[24], done: true }, { id: 'l3', kind: 'check', text: w[25], done: false }] },
      { ...m('n2'), title: w[26], editedAt: now - 2e8, lines: [{ id: 'l4', kind: 'text', text: w[27] }] },
    ],
    sessions: Array.from({ length: 14 }, (_, k) => ({ ...m('s' + k, k * DAY + 4e6), mode: 'focus', label: w[k % 4], plannedMin: 25, minutes: 15 + (k * 7) % 40, completed: true, day: key(-(k % 7)) })),
    stats: { activeDays: days, plannedDays: days.slice(0, 20), bestStreak: 40, promiseDay: key(-40), celebratedDay: key(0) },
    settings: { onboarded: true, theme: 'dark', plan: 'premium', name: 'Sam', why: w[28], use24h: true, tourDone: true, tourSeen: true, language: { en: 'en-GB', ar: 'ar', ur: 'ur' }[lang], ...extraSettings },
  };
  return Object.fromEntries(Object.entries(data).map(([k, v]) => ['doit:' + k, JSON.stringify(v)]));
};
const code = getLocales()[0]?.languageCode;
const lang = code === 'ar' || code === 'ur' ? code : 'en';
const now = Date.now();
const DATA = seed(now, lang, { language: 'system' });
// Two reminders that are due, for the "Due now" banner.
const r = JSON.parse(DATA['doit:reminders']);
r[0].remindAt = now - 6e4;
r[1].remindAt = now - 12e4;
DATA['doit:reminders'] = JSON.stringify(r);
export const sample = (k: string): string | null => DATA[k.startsWith('doit:') ? k : `doit:${k}`] ?? null;
