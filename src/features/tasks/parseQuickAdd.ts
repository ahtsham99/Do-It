import { addDays, minutesBetween, todayKey, weekday, type DayKey, type TimeKey } from '@/lib/dates';

export interface ParsedQuickAdd {
  title: string;
  date?: DayKey;
  time?: TimeKey;
  /** Minutes, from "7-8am", "9:00-10:30" or "for 1h". */
  duration?: number;
  /** Where the understood bits are in the input: [start, end) character ranges, in order. */
  spans: [number, number][];
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const SHORT = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const pad = (n: number) => String(n).padStart(2, '0');
/** Something a clock can show. "3:75pm" and "at 99" aren't, so they stay in the title. */
const onClock = (h: string, m = '0') => Number(h) < 24 && Number(m) < 60;

/**
 * Understands the little bits people type naturally:
 * "Gym tomorrow at 7am", "Wake up at 5.20am", "Call mum 18:30", "Dentist friday 3pm",
 * "Read tonight", "Pay rent next week". Anything not understood stays in the title.
 */
export function parseQuickAdd(input: string, today: DayKey = todayKey()): ParsedQuickAdd {
  let text = ` ${input.trim()} `;
  // text[i] lines up with input[i - 1 + lead]; matches are blanked to the same length to keep it that way.
  const lead = input.length - input.trimStart().length;
  const spans: [number, number][] = [];
  let date: DayKey | undefined;
  let time: TimeKey | undefined;
  let duration: number | undefined;

  // `fn` returns false to say "not a date or time after all": the text is left alone.
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => unknown) => {
    const m = text.match(re);
    if (m && m.index !== undefined) {
      if (fn(m) === false) return;
      // Highlight the match without its leading space.
      const skip = m[0].length - m[0].trimStart().length;
      const start = m.index + skip - 1 + lead;
      spans.push([start, start + m[0].trimEnd().length - skip]);
      text = text.slice(0, m.index) + ' '.repeat(m[0].length) + text.slice(m.index + m[0].length);
    }
  };

  // Ranges: "7-8am", "7am-8:30am", "9:00-10:30", "from 2 to 4pm".
  // A bare "10-20" or "3 to 5" is a count, not a time ("Read pages 10-20").
  take(/\s(from\s+)?(\d{1,2})(?:[:.](\d{2}))?(?:\s*(am|pm))?\s*(?:-|–|to)\s*(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?\b/i, (m) => {
    const [, from, h1, m1, mer1, h2, m2, mer2] = m;
    if (!from && !mer1 && !mer2 && m1 === undefined && m2 === undefined) return false;
    if (!onClock(h1, m1) || !onClock(h2, m2)) return false;
    const endMer = mer2?.toLowerCase();
    const startMer = mer1?.toLowerCase() ?? endMer;
    const to24 = (h: number, mer?: string) => (mer ? (h % 12) + (mer === 'pm' ? 12 : 0) : h);
    let sh = to24(Number(h1), startMer);
    const eh = to24(Number(h2), endMer);
    // "11-1pm": start is am when it would otherwise be after the end
    if (startMer && !mer1 && sh > eh) sh -= 12;
    const start = sh * 60 + Number(m1 ?? 0);
    const end = eh * 60 + Number(m2 ?? 0);
    if (!(end > start && sh >= 0)) return false;
    time = `${pad(Math.floor(start / 60))}:${pad(start % 60)}`;
    duration = end - start;
  });
  // "for 1h", "for 30 min", "for 1.5 hours", "for 2 hrs". A plan fits in its day, so "Fast for 48 hours" is a title.
  take(/\sfor\s+(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|m|min|mins|minutes)\b/i, (m) => {
    const minutes = Math.round(Number(m[1]) * (/^h/i.test(m[2]) ? 60 : 1));
    if (!(minutes > 0 && minutes < 24 * 60)) return false;
    duration = minutes;
  });

  // Times: "at 3pm", "3:30 pm", "15:00", "at 9", "noon", "midnight"
  if (!time) take(/\s(?:at\s+)?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i, (m) => {
    if (!onClock(m[1], m[2])) return false;
    let h = Number(m[1]) % 12;
    if (m[3].toLowerCase() === 'pm') h += 12;
    time = `${pad(h)}:${pad(Number(m[2] ?? 0))}`;
  });
  // "610am", "1130pm"
  if (!time)
    take(/\s(?:at\s+)?(\d{1,2})([0-5]\d)\s*(am|pm)\b/i, (m) => {
      if (!onClock(m[1])) return false;
      let h = Number(m[1]) % 12;
      if (m[3].toLowerCase() === 'pm') h += 12;
      time = `${pad(h)}:${m[2]}`;
    });
  if (!time) take(/\s(?:at\s+)?([01]?\d|2[0-3])[:.]([0-5]\d)\b/, (m) => (time = `${pad(Number(m[1]))}:${m[2]}`));
  if (!time)
    take(/\sat\s+(\d{1,2})\b(?![:.]\d)/i, (m) => {
      const h = Number(m[1]);
      if (h > 24) return false;
      // "at 7" → 7am before 7, otherwise assume the evening for small numbers. "at 24" is midnight.
      time = h === 24 ? '23:59' : `${pad(h <= 6 ? h + 12 : h)}:00`;
    });
  if (!time) take(/\s(?:at\s+)?noon\b/i, () => (time = '12:00'));
  if (!time) take(/\s(?:at\s+)?midnight\b/i, () => (time = '23:59'));

  // Days
  take(/\s(today|tod)\b/i, () => (date = today));
  take(/\s(tomorrow|tmrw|tmr)\b/i, () => (date = addDays(today, 1)));
  take(/\snext\s+week\b/i, () => (date = addDays(today, 7)));
  // Full day names anywhere; short ones ("sat", "sun", "wed") only after "on" or "next",
  // so "Study for SAT" and "Get some sun" stay as they are.
  take(/\s(?:(?:on\s+)?(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(?:on\s+(?:next\s+)?|next\s+)(sun|mon|tue|tues|wed|thu|thur|thurs|fri|sat))\b/i, (m) => {
    const w = (m[1] ?? m[2]).toLowerCase().slice(0, 3);
    const target = Math.max(DAYS.findIndex((d) => d.startsWith(w)), SHORT.indexOf(w));
    const diff = (target - weekday(today) + 7) % 7 || 7;
    date = addDays(today, diff);
  });

  // Parts of the day
  // A leading "Morning pages" or "Evening walk" is the name of the thing, not when.
  const partOfDay = (word: string, at: TimeKey) =>
    take(new RegExp(`\\s(this\\s+)?${word}\\b`, 'i'), (m) => {
      if (!m[1] && m.index === 0 && text.slice(m[0].length).trim()) return false;
      time = at;
    });
  if (!time) partOfDay('morning', '09:00');
  if (!time) partOfDay('afternoon', '14:00');
  if (!time) partOfDay('evening', '19:00');
  if (!time)
    take(/\stonight\b/i, () => {
      time = '20:00';
      date = date ?? today;
    });

  // No overnight plans: one that would run past midnight ends at 23:59, like in the editor.
  if (time && duration) duration = Math.min(duration, minutesBetween(time, '23:59'));

  const title = text.replace(/\s+/g, ' ').replace(/\s(on|at|by)\s*$/i, '').trim();
  spans.sort((a, b) => a[0] - b[0]);
  return { title: title || input.trim(), date, time, ...(duration ? { duration } : {}), spans };
}
