import { addDays, combine, todayKey, toKey, weekday, type DayKey } from '@/lib/dates';

/**
 * Dates and times typed in the app's languages, on top of the English quick-add
 * parser: "Mama anrufen morgen 18 Uhr", "Llamar a mamá mañana a las 18:00",
 * "明天下午6点 给妈妈打电话", "내일 오후 6시 엄마한테 전화". What's understood is
 * taken out of the title. Every language is tried, so a French phone can still
 * type "demain" or "tomorrow".
 */

interface Words {
  /** Longest phrases first within each group where one contains another. */
  today: string[];
  tomorrow: string[];
  dayAfter: string[];
  tonight: string[];
  nextWeek: string[];
}

const WORDS: Record<string, Words> = {
  es: { today: ['hoy'], tomorrow: ['mañana'], dayAfter: ['pasado mañana'], tonight: ['esta noche'], nextWeek: ['la semana que viene', 'la próxima semana', 'próxima semana'] },
  fr: { today: ['aujourd’hui', "aujourd'hui"], tomorrow: ['demain'], dayAfter: ['après-demain'], tonight: ['ce soir'], nextWeek: ['la semaine prochaine', 'semaine prochaine'] },
  de: { today: ['heute'], tomorrow: ['morgen'], dayAfter: ['übermorgen'], tonight: ['heute abend'], nextWeek: ['nächste woche'] },
  it: { today: ['oggi'], tomorrow: ['domani'], dayAfter: ['dopodomani'], tonight: ['stasera'], nextWeek: ['la prossima settimana', 'la settimana prossima', 'prossima settimana'] },
  tr: { today: ['bugün'], tomorrow: ['yarın'], dayAfter: ['öbür gün', 'yarından sonra'], tonight: ['bu akşam'], nextWeek: ['gelecek hafta', 'haftaya'] },
  id: { today: ['hari ini'], tomorrow: ['besok'], dayAfter: ['lusa'], tonight: ['malam ini'], nextWeek: ['minggu depan'] },
  ms: { today: ['hari ini'], tomorrow: ['esok'], dayAfter: ['lusa'], tonight: ['malam ini'], nextWeek: ['minggu depan'] },
  ru: { today: ['сегодня'], tomorrow: ['завтра'], dayAfter: ['послезавтра'], tonight: ['сегодня вечером'], nextWeek: ['на следующей неделе'] },
  ja: { today: ['今日', 'きょう'], tomorrow: ['明日', 'あした'], dayAfter: ['明後日', 'あさって'], tonight: ['今夜', '今晩'], nextWeek: ['来週'] },
  ko: { today: ['오늘'], tomorrow: ['내일'], dayAfter: ['모레'], tonight: ['오늘 밤', '오늘밤'], nextWeek: ['다음 주', '다음주'] },
  zh: { today: ['今天'], tomorrow: ['明天'], dayAfter: ['后天', '後天'], tonight: ['今晚'], nextWeek: ['下周', '下週', '下星期'] },
  hi: { today: ['आज'], tomorrow: ['कल'], dayAfter: ['परसों'], tonight: ['आज रात'], nextWeek: ['अगले हफ्ते', 'अगले हफ़्ते', 'अगले सप्ताह'] },
  ur: { today: ['آج'], tomorrow: ['کل'], dayAfter: ['پرسوں'], tonight: ['آج رات'], nextWeek: ['اگلے ہفتے'] },
  ar: { today: ['اليوم'], tomorrow: ['غدًا', 'غداً', 'غدا', 'بكرة', 'بكره'], dayAfter: ['بعد غد', 'بعد بكرة'], tonight: ['الليلة'], nextWeek: ['الأسبوع القادم', 'الاسبوع القادم'] },
};

/** Words that just introduce a time ("at 6"), dropped together with it. */
const AT = '(?:a las|a la|à|um|alle|all’|all\'|saat|jam|pukul|в|الساعة|at)';

// Arabic-Indic, Persian/Urdu and Devanagari digits → 0-9 (one character each, so positions hold).
const DIGITS: [number, number][] = [
  [0x0660, 0x0669],
  [0x06f0, 0x06f9],
  [0x0966, 0x096f],
];
function latinDigits(s: string) {
  return s.replace(/[٠-٩۰-۹०-९]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const range = DIGITS.find(([a, b]) => code >= a && code <= b)!;
    return String(code - range[0]);
  });
}

const isLetter = (ch: string | undefined) => !!ch && (ch.toLowerCase() !== ch.toUpperCase() || /[؀-ۿऀ-ॿÀ-ɏ]/.test(ch));
// Scripts without spaces between words match anywhere; others need word edges.
const spaced = (w: string) => !/[぀-ヿ一-鿿가-힯]/.test(w);

const pad = (n: number) => String(n).padStart(2, '0');

/** Weekday names in the app's language (and Chinese/Japanese short forms). */
function weekdayNames(locale: string) {
  const names: { name: string; day: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(2024, 0, 7 + i); // a Sunday
    try {
      const long = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(d).toLowerCase();
      names.push({ name: long, day: i });
      if (long.endsWith('曜日')) names.push({ name: long.slice(0, -1), day: i });
      if (long.startsWith('星期')) names.push({ name: `周${long.slice(2)}`, day: i }, { name: `週${long.slice(2)}`, day: i }, { name: `礼拜${long.slice(2)}`, day: i });
    } catch {
      // Unknown locale: no names.
    }
  }
  // Longest first, so "星期一" wins over shorter overlaps.
  return names.sort((a, b) => b.name.length - a.name.length);
}

export interface When {
  title: string;
  date?: DayKey;
  time?: string;
  /** Minutes from now ("in 2 hours"). */
  inMinutes?: number;
}

/** Find dates and times in `input` (any supported language) and take them out of the title. */
export function parseWhen(input: string, locale: string, today: DayKey = todayKey()): When {
  let text = latinDigits(input);
  let lower = text.toLowerCase();
  let date: DayKey | undefined;
  let time: string | undefined;
  let inMinutes: number | undefined;

  const cut = (start: number, end: number) => {
    text = `${text.slice(0, start)} ${text.slice(end)}`;
    lower = text.toLowerCase();
  };
  /** Find a word or phrase (with word edges where the script has spaces) and remove it. */
  const findWord = (w: string) => {
    let from = 0;
    for (;;) {
      const i = lower.indexOf(w, from);
      if (i < 0) return false;
      const ok = !spaced(w) || (!isLetter(lower[i - 1]) && !isLetter(lower[i + w.length]));
      if (ok) {
        cut(i, i + w.length);
        return true;
      }
      from = i + 1;
    }
  };
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => boolean | void) => {
    const m = text.match(re);
    if (!m || m.index === undefined) return;
    if (fn(m) === false) return;
    cut(m.index, m.index + m[0].length);
  };
  const setTime = (h: number, min = 0) => {
    if (h > 23 || min > 59) return false;
    time = `${pad(h)}:${pad(min)}`;
  };

  // "in 2 hours", "in 30 minutes" (a few common languages)
  take(/(?:^|\s)(?:in|en|dans|tra|fra|через|dalam)\s+(\d{1,3})\s*(h|hrs?|hours?|horas?|heures?|stunden?|ore|saat|jam|час\w*|m|mins?|minutes?|minutos?|minuten?|minuti|dakika|menit|minit|мин\w*)(?=\s|$)/i, (m) => {
    const n = Number(m[1]);
    inMinutes = /^(h|hr|hour|hora|heure|stund|ore|saat|jam|час)/i.test(m[2]) ? n * 60 : n;
  });
  take(/(\d{1,3})\s*(小时|小時|時間|시간|分钟|分鐘|分|분)\s*(后|後|후)/, (m) => {
    inMinutes = /分|분/.test(m[2]) ? Number(m[1]) : Number(m[1]) * 60;
  });

  // Chinese and Japanese: 下午6点, 午後6時半, 6点30分
  if (!time)
    take(/(?:(午前|午後|上午|下午|晚上|早上|中午)\s*)?(\d{1,2})\s*(?:時|点|點)(?:\s*(半)|\s*(\d{1,2})\s*分)?/, (m) => {
      let h = Number(m[2]);
      if (m[1] && /午後|下午|晚上/.test(m[1]) && h < 12) h += 12;
      return setTime(h, m[3] ? 30 : Number(m[4] ?? 0));
    });
  // Korean: 오후 6시 30분, 6시 반
  if (!time)
    take(/(?:(오전|오후|저녁|아침)\s*)?(\d{1,2})\s*시(?:\s*(반)|\s*(\d{1,2})\s*분)?/, (m) => {
      let h = Number(m[2]);
      if (m[1] && /오후|저녁/.test(m[1]) && h < 12) h += 12;
      return setTime(h, m[3] ? 30 : Number(m[4] ?? 0));
    });
  // 18:30, 18.30, 18h30, "à 18h30", "um 18:30"
  if (!time)
    take(new RegExp(`(?:^|\\s)(?:${AT}\\s*)?(\\d{1,2})\\s*[:.h]\\s*(\\d{2})(?!\\d)(?!\\s*(?:am|pm)\\b)(?:\\s*uhr)?`, 'i'), (m) => setTime(Number(m[1]), Number(m[2])));
  // 18h, 18 Uhr, 6 बजे, 6 بجے
  if (!time) take(new RegExp(`(?:^|\\s)(?:${AT}\\s*)?(\\d{1,2})\\s*(?:h|uhr|बजे|بجے)(?=\\s|$)`, 'i'), (m) => setTime(Number(m[1])));
  // "a las 6", "alle 18", "saat 18", "jam 7", "в 7"
  if (!time)
    take(/(?:^|\s)(?:a las|alle|saat|jam|pukul|в|الساعة)\s+(\d{1,2})(?=\s|$)/i, (m) => {
      const h = Number(m[1]);
      return setTime(h <= 6 ? h + 12 : h);
    });

  // Days: the longest phrases first ("heute abend" before "heute", "pasado mañana" before "mañana").
  for (const w of Object.values(WORDS)) {
    if (!date && w.tonight.some(findWord)) {
      date = today;
      time = time ?? '20:00';
    }
    if (!date && w.dayAfter.some(findWord)) date = addDays(today, 2);
    if (!date && w.nextWeek.some(findWord)) date = addDays(today, 7);
    if (!date && w.tomorrow.some(findWord)) date = addDays(today, 1);
    if (!date && w.today.some(findWord)) date = today;
  }
  if (!date)
    for (const { name, day } of weekdayNames(locale)) {
      if (findWord(name)) {
        date = addDays(today, (day - weekday(today) + 7) % 7 || 7);
        break;
      }
    }

  const title = text
    .replace(/\s+/g, ' ')
    .replace(new RegExp(`\\s${AT}\\s*$`, 'i'), '')
    .trim();
  return { title: title || input.trim(), date, time, inMinutes };
}

/** A parsed date/time → when to alert (a day alone means 9am; a time already past today means tomorrow). */
export function alertTime(w: Pick<When, 'date' | 'time' | 'inMinutes'>, now = new Date()): number | null {
  if (w.inMinutes) return now.getTime() + w.inMinutes * 60_000;
  if (!w.date && !w.time) return null;
  let at = combine(w.date ?? toKey(now), w.time ?? '09:00').getTime();
  if (!w.date && at <= now.getTime()) at += 86_400_000;
  return at;
}
