import { getCalendars, getLocales } from 'expo-localization';
import { I18nManager, Platform } from 'react-native';

import { pluralCategory } from './plural';


/** A translation: plain text, or plural forms (Intl.PluralRules categories). */
export type Entry = string | Partial<Record<Intl.LDMLPluralRule, string>>;
export type Dictionary = Record<string, Entry>;

/** Base languages: one dictionary each. */
export const LANGUAGES = [
  { code: 'en', name: 'English', rtl: false },
  { code: 'ar', name: 'العربية', rtl: true },
  { code: 'ur', name: 'اردو', rtl: true },
  { code: 'hi', name: 'हिन्दी', rtl: false },
  { code: 'es', name: 'Español', rtl: false },
  { code: 'fr', name: 'Français', rtl: false },
  { code: 'de', name: 'Deutsch', rtl: false },
  { code: 'it', name: 'Italiano', rtl: false },
  { code: 'tr', name: 'Türkçe', rtl: false },
  { code: 'id', name: 'Bahasa Indonesia', rtl: false },
  { code: 'ms', name: 'Bahasa Melayu', rtl: false },
  { code: 'ru', name: 'Русский', rtl: false },
  { code: 'ja', name: '日本語', rtl: false },
  { code: 'ko', name: '한국어', rtl: false },
  { code: 'zh-Hans', name: '简体中文', rtl: false },
  { code: 'zh-Hant', name: '繁體中文', rtl: false },
] as const;
export type LanguageCode = (typeof LANGUAGES)[number]['code'];

/**
 * Each language is its own file, loaded only when it's chosen, so the app
 * doesn't download all fifteen at start-up. English needs no file.
 */
const LOADERS: Record<Exclude<LanguageCode, 'en'>, () => Promise<{ default: Dictionary }>> = {
  ar: () => import('./locales/ar'),
  ur: () => import('./locales/ur'),
  hi: () => import('./locales/hi'),
  es: () => import('./locales/es'),
  fr: () => import('./locales/fr'),
  de: () => import('./locales/de'),
  it: () => import('./locales/it'),
  tr: () => import('./locales/tr'),
  id: () => import('./locales/id'),
  ms: () => import('./locales/ms'),
  ru: () => import('./locales/ru'),
  ja: () => import('./locales/ja'),
  ko: () => import('./locales/ko'),
  'zh-Hans': () => import('./locales/zh-Hans'),
  'zh-Hant': () => import('./locales/zh-Hant'),
};
const DICTS: Partial<Record<LanguageCode, Dictionary>> = {};

/** Has this language's text been loaded? (English always has.) */
export function isLanguageLoaded(code: LanguageCode) {
  return code === 'en' || !!DICTS[code];
}

/** Load a language's text. If it can't be loaded, the app stays readable in English. */
export async function loadLanguage(code: LanguageCode): Promise<void> {
  if (code === 'en' || isLanguageLoaded(code)) return;
  try {
    DICTS[code] = (await LOADERS[code]()).default;
  } catch (e) {
    console.warn(`[i18n] couldn't load ${code}`, e);
    DICTS[code] = {};
  }
}

/** Regional versions: same dictionary, local spelling, words, money and date order. */
type Variant = { id: string; lang: LanguageCode; name: string; english: string; fix?: (s: string) => string };

// US and Canadian spelling; money and "mum" follow the region.
const spell = (us: boolean, money: string, mum = 'mum') => (s: string) => {
  let r = s.replace(/£/g, money).replace(/\bmum\b/g, mum);
  if (us) {
    r = r
      .replace(/olour/g, 'olor')
      .replace(/(custom|minim|organ|real|recogn|priorit|personal)is(e|ed|es|ing)\b/gi, '$1iz$2')
      .replace(/\bpractise/g, 'practice')
      .replace(/avourite/g, 'avorite')
      .replace(/\bcentre/g, 'center')
      .replace(/\buni\b/g, 'college');
  }
  return r;
};
// Latin American Spanish: celular instead of móvil, and curly quotes.
const latam = (s: string) =>
  s
    .replace(/\bmóvil\b/g, 'celular')
    .replace(/\bMóvil\b/g, 'Celular')
    .replace(/^Vale$/, 'Está bien')
    .replace(/«/g, '“')
    .replace(/»/g, '”');
// Swiss German has no ß.
const swiss = (s: string) => s.replace(/ß/g, 'ss');

export const VARIANTS: Variant[] = [
  { id: 'en-GB', lang: 'en', name: 'English (UK)', english: 'English (United Kingdom)' },
  { id: 'en-US', lang: 'en', name: 'English (US)', english: 'English (United States)', fix: spell(true, '$', 'mom') },
  { id: 'en-AU', lang: 'en', name: 'English (Australia)', english: 'English (Australia)', fix: spell(false, '$') },
  { id: 'en-CA', lang: 'en', name: 'English (Canada)', english: 'English (Canada)', fix: spell(false, '$', 'mom') },
  { id: 'en-IN', lang: 'en', name: 'English (India)', english: 'English (India)', fix: spell(false, '₹') },
  { id: 'en-SG', lang: 'en', name: 'English (Singapore)', english: 'English (Singapore)', fix: spell(false, 'S$') },
  { id: 'ar', lang: 'ar', name: 'العربية', english: 'Arabic' },
  { id: 'ur', lang: 'ur', name: 'اردو', english: 'Urdu' },
  { id: 'hi-IN', lang: 'hi', name: 'हिन्दी', english: 'Hindi' },
  { id: 'es-ES', lang: 'es', name: 'Español (España)', english: 'Spanish (Spain)' },
  { id: 'es-MX', lang: 'es', name: 'Español (México)', english: 'Spanish (Mexico)', fix: latam },
  { id: 'es-US', lang: 'es', name: 'Español (Estados Unidos)', english: 'Spanish (United States)', fix: latam },
  { id: 'fr-FR', lang: 'fr', name: 'Français (France)', english: 'French (France)' },
  { id: 'fr-CA', lang: 'fr', name: 'Français (Canada)', english: 'French (Canada)' },
  { id: 'de-DE', lang: 'de', name: 'Deutsch (Deutschland)', english: 'German (Germany)' },
  { id: 'de-AT', lang: 'de', name: 'Deutsch (Österreich)', english: 'German (Austria)' },
  { id: 'de-CH', lang: 'de', name: 'Deutsch (Schweiz)', english: 'German (Switzerland)', fix: swiss },
  { id: 'it-IT', lang: 'it', name: 'Italiano', english: 'Italian' },
  { id: 'tr-TR', lang: 'tr', name: 'Türkçe', english: 'Turkish' },
  { id: 'id-ID', lang: 'id', name: 'Bahasa Indonesia', english: 'Indonesian' },
  { id: 'ms-MY', lang: 'ms', name: 'Bahasa Melayu', english: 'Malay' },
  { id: 'ru-RU', lang: 'ru', name: 'Русский', english: 'Russian' },
  { id: 'ja-JP', lang: 'ja', name: '日本語', english: 'Japanese' },
  { id: 'ko-KR', lang: 'ko', name: '한국어', english: 'Korean' },
  { id: 'zh-CN', lang: 'zh-Hans', name: '简体中文（中国大陆）', english: 'Chinese, Simplified (China Mainland)' },
  { id: 'zh-TW', lang: 'zh-Hant', name: '繁體中文（台灣）', english: 'Chinese, Traditional (Taiwan)' },
  { id: 'zh-HK', lang: 'zh-Hant', name: '繁體中文（香港）', english: 'Chinese, Traditional (Hong Kong)' },
];

let variant: Variant = VARIANTS[0];
let lang: LanguageCode = 'en';

const byId = (id: string) => VARIANTS.find((v) => v.id === id);
/** First listed version of a language (old saved settings stored just "en", "es"…). */
const firstOf = (code: string) => VARIANTS.find((v) => v.lang === code || v.id === code || v.id.split('-')[0] === code);

/** The phone's language and region, matched to the closest version we have; otherwise UK English. */
export function deviceVariant(): Variant {
  try {
    const l = getLocales()[0];
    const code = l?.languageCode ?? 'en';
    const region = l?.regionCode ?? '';
    if (code === 'zh') {
      const hant = l?.languageScriptCode === 'Hant' || ['TW', 'HK', 'MO'].includes(region);
      return byId(hant ? (region === 'HK' || region === 'MO' ? 'zh-HK' : 'zh-TW') : 'zh-CN')!;
    }
    if (code === 'yue') return byId('zh-HK')!;
    if (code === 'es' && region && !['ES', 'US'].includes(region)) return byId('es-MX')!;
    return byId(`${code}-${region}`) ?? firstOf(code) ?? VARIANTS[0];
  } catch {
    return VARIANTS[0];
  }
}

/** The version for a saved setting ("system", a version id, or an old language code). */
export function resolveVariant(setting: string | undefined): Variant {
  if (!setting || setting === 'system') return deviceVariant();
  return byId(setting) ?? firstOf(setting) ?? deviceVariant();
}
export function variantName(setting: string | undefined) {
  return resolveVariant(setting).name;
}

export function currentLanguage() {
  return lang;
}
export function currentVariant() {
  return variant.id;
}

export function isRTL(code: LanguageCode = lang) {
  return LANGUAGES.find((l) => l.code === code)?.rtl ?? false;
}

/**
 * Is the screen actually laid out right-to-left? On the phone that only
 * changes after a restart, so a fresh switch to Arabic or Urdu still draws
 * left-to-right until then. Use this (not isRTL) for anything that positions
 * or moves things on screen.
 */
export function layoutRTL() {
  return Platform.OS === 'web' ? isRTL() : I18nManager.isRTL;
}

/**
 * `x` for scrollTo on a sideways list, to be `x` from the list's start. `most` is
 * how far the list can scroll (its content's width less its own). Running
 * right-to-left, a browser counts down from 0 and iPhone counts from the left edge.
 */
export function scrollX(x: number, most: number) {
  if (!layoutRTL()) return x;
  return Platform.OS === 'web' ? -x : most - x;
}

type SidewaysScroll = { contentOffset: { x: number }; contentSize: { width: number }; layoutMeasurement: { width: number } };

/** The other way round: how far from its start a sideways list is, from its scroll event. */
export function scrolledX({ contentOffset, contentSize, layoutMeasurement }: SidewaysScroll) {
  return scrollX(contentOffset.x, contentSize.width - layoutMeasurement.width);
}

/**
 * Style for something placed `x` from the left edge of the screen, whatever the
 * language (next to a finger, or over something measured). iPhone swaps a plain
 * `left` and `right` when it runs right-to-left; a browser doesn't.
 */
export function screenLeft(x: number): { left: number } | { right: number } {
  return Platform.OS !== 'web' && layoutRTL() ? { right: x } : { left: x };
}

/**
 * Where a text starts when its style doesn't say. In Arabic and Urdu iPhone starts
 * every text on the right; a browser goes by the letters, so a number, an emoji
 * or a name like "Sam" would stay on the left.
 */
export function textStart(): { textAlign: 'right' } | null {
  return Platform.OS === 'web' && layoutRTL() ? { textAlign: 'right' } : null;
}

/**
 * The same for a text field, where it's the other way round: iPhone leaves its hint
 * on the left until you tap it. (In a browser the page's own styles do this, in
 * public/index.html.)
 */
export function fieldStart(): { textAlign: 'right' } | null {
  return Platform.OS !== 'web' && layoutRTL() ? { textAlign: 'right' } : null;
}

/** Locale for Intl (dates, plurals). Latin digits everywhere, so numbers stay consistent. */
export function locale() {
  return lang === 'ar' || lang === 'ur' ? `${lang}-u-nu-latn` : variant.id;
}

/**
 * The same, written the way iOS names a locale, with the clock fixed to 12 or
 * 24 hours: "en_GB@hours=h12". iPhone's own time picker has no 24-hour switch;
 * without this it follows the phone's clock, whatever the app's setting says.
 * A plain "en_US" or "en_GB" isn't enough: those give way to 24-Hour Time in
 * iPhone's own Settings.
 */
export function clockLocale(use24h = false) {
  const hours = `hours=${use24h ? 'h23' : 'h12'}`;
  return lang === 'ar' || lang === 'ur' ? `${lang}@${hours};numbers=latn` : `${variant.id.replace('-', '_')}@${hours}`;
}

/**
 * The same for iPhone's own date picker: the app's language, and the everyday
 * calendar like every other date in the app. Left to itself it writes the months in
 * English (the only language the app file names), and on a phone set to Saudi
 * Arabia it counts in the Islamic calendar.
 */
export function dateLocale() {
  const calendar = 'calendar=gregorian';
  return lang === 'ar' || lang === 'ur' ? `${lang}@${calendar};numbers=latn` : `${variant.id.replace('-', '_')}@${calendar}`;
}

/** Is the phone itself set to a 24-hour clock? */
export function deviceUses24h() {
  try {
    return getCalendars()[0]?.uses24hourClock ?? false;
  } catch {
    return false;
  }
}

/**
 * Switch language. Web flips the page direction straight away; the native app
 * needs a restart to flip (returns true when one is needed).
 */
export function applyLanguage(v: Variant, direction = true): boolean {
  variant = v;
  lang = v.lang;
  const code = v.id;
  const rtl = isRTL(lang);
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = code;
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    }
    return false;
  }
  // Before saved settings are in, the language is only a guess (the phone's):
  // flipping the saved direction then would undo the person's choice.
  if (!direction) return false;
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true;
  }
  return false;
}

const regional = (s: string) => (variant.fix ? variant.fix(s) : s);
const fill = (s: string, vars?: Record<string, string | number | null | undefined>) => (vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s);

/**
 * Translate. The English text is the key, so anything missing falls back to
 * English. `{name}` placeholders are filled from `vars`.
 */
export function t(en: string, vars?: Record<string, string | number | null | undefined>): string {
  const e = lang === 'en' ? undefined : DICTS[lang]?.[en];
  const s = typeof e === 'string' ? e : typeof e === 'object' ? (e.other ?? en) : en;
  return fill(regional(s), vars);
}

/**
 * Plural: tn(3, '{n} plan', '{n} plans'). Other languages store the plural
 * forms they need under the English plural text.
 */
export function tn(n: number, one: string, other: string, vars?: Record<string, string | number | null | undefined>): string {
  const v = { n, ...vars };
  if (lang === 'en') return fill(regional(n === 1 ? one : other), v);
  const e = DICTS[lang]?.[other] ?? DICTS[lang]?.[one];
  if (!e) return fill(n === 1 ? one : other, v);
  if (typeof e === 'string') return fill(regional(e), v);
  // Not Intl.PluralRules: Hermes doesn't have it, and it crashed the native app.
  const cat = pluralCategory(lang, n);
  return fill(regional(e[cat] ?? e.other ?? other), v);
}

/** Marks text for translation without translating it yet (for constants made at load time). */
export const tk = (en: string) => en;
