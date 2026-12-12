import { describe, expect, it } from '@jest/globals';

import { LANGUAGES } from '../index';
import { pluralCategory } from '../plural';

// Intl locale for each app language (what tn() used to pass to Intl.PluralRules).
const LOCALE: Record<string, string> = { 'zh-Hans': 'zh-Hans', 'zh-Hant': 'zh-Hant' };

describe('pluralCategory', () => {
  it('matches Intl.PluralRules for every language', () => {
    const counts = [...Array.from({ length: 251 }, (_, i) => i), 1000, 1001, 1000000, 2000000, 1.5, 0.5];
    for (const { code } of LANGUAGES) {
      const rules = new Intl.PluralRules(LOCALE[code] ?? code);
      for (const n of counts) expect([code, n, pluralCategory(code, n)]).toEqual([code, n, rules.select(n)]);
    }
  });
});

// Hermes (the native JS engine) only has Intl.Collator, DateTimeFormat and
// NumberFormat. Anything else throws on the phone but works in tests and on web.
describe('Intl use', () => {
  // Node built-ins (the app's types don't include Node's).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readdirSync, readFileSync, statSync } = require('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('path');
  const root = join(process.cwd(), 'src');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f: string) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return f === '__tests__' ? [] : files(p);
      return /\.tsx?$/.test(f) ? [p] : [];
    });
  it('sticks to what Hermes supports', () => {
    const bad = files(root).filter((p) =>
      /new\s+Intl\.(PluralRules|RelativeTimeFormat|ListFormat|Segmenter|DisplayNames|Locale)\b/.test(readFileSync(p, 'utf8')),
    );
    expect(bad).toEqual([]);
  });
});

