/**
 * Plural category for a count, by CLDR's cardinal rules for the languages the
 * app ships. Hermes (the iOS/Android JS engine) has no Intl.PluralRules, so
 * calling it there throws and took the whole app down in any language but
 * English. These rules match Intl.PluralRules (see the test) and work on every
 * engine.
 */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export function pluralCategory(lang: string, n: number): PluralCategory {
  const abs = Math.abs(n);
  const whole = Number.isInteger(abs); // CLDR "v = 0": no visible fraction digits
  const i = Math.floor(abs);
  const million = whole && i !== 0 && i % 1000000 === 0;
  switch (lang) {
    case 'ja':
    case 'ko':
    case 'zh-Hans':
    case 'zh-Hant':
    case 'id':
    case 'ms':
      return 'other';
    case 'ar': {
      if (!whole) return 'other';
      const m = i % 100;
      if (i === 0) return 'zero';
      if (i === 1) return 'one';
      if (i === 2) return 'two';
      if (m >= 3 && m <= 10) return 'few';
      if (m >= 11 && m <= 99) return 'many';
      return 'other';
    }
    case 'ru': {
      if (!whole) return 'other';
      const m10 = i % 10;
      const m100 = i % 100;
      if (m10 === 1 && m100 !== 11) return 'one';
      if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'few';
      return 'many';
    }
    case 'fr':
      if (i === 0 || i === 1) return 'one';
      return million ? 'many' : 'other';
    case 'es':
      if (abs === 1) return 'one';
      return million ? 'many' : 'other';
    case 'it':
      if (i === 1 && whole) return 'one';
      return million ? 'many' : 'other';
    case 'hi':
      return i === 0 || abs === 1 ? 'one' : 'other';
    case 'tr':
      return abs === 1 ? 'one' : 'other';
    default: // en, de, ur
      return i === 1 && whole ? 'one' : 'other';
  }
}
