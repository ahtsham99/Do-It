import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { I18nManager, Platform } from 'react-native';

import { applyLanguage, resolveVariant, screenLeft, scrollX, textStart } from '../index';

const on = (os: 'ios' | 'web', language: string) => {
  jest.replaceProperty(Platform, 'OS', os);
  // On the phone the layout follows I18nManager (it changes with a restart), in a browser the language.
  jest.replaceProperty(I18nManager, 'isRTL', language === 'ar' || language === 'ur');
  applyLanguage(resolveVariant(language), false);
};

afterEach(() => {
  jest.restoreAllMocks();
  applyLanguage(resolveVariant('en-GB'), false);
});

describe('right-to-left placement', () => {
  it('changes nothing left-to-right', () => {
    for (const os of ['ios', 'web'] as const) {
      on(os, 'en-GB');
      expect(scrollX(120)).toBe(120);
      expect(screenLeft(40)).toEqual({ left: 40 });
      expect(textStart()).toBeNull();
    }
  });

  it('counts sideways scrolling down from 0 in a browser only', () => {
    on('web', 'ar');
    expect(scrollX(120)).toBe(-120);
    on('ios', 'ar');
    expect(scrollX(120)).toBe(120);
  });

  it('keeps a measured place where it is on iPhone, which swaps left and right', () => {
    on('ios', 'ur');
    expect(screenLeft(40)).toEqual({ right: 40 });
    on('web', 'ur');
    expect(screenLeft(40)).toEqual({ left: 40 });
  });

  it('starts text on the right in a browser too', () => {
    on('web', 'ar');
    expect(textStart()).toEqual({ textAlign: 'right' });
    // iPhone does it by itself.
    on('ios', 'ar');
    expect(textStart()).toBeNull();
  });
});

// iPhone turns marginLeft and friends round by itself in Arabic and Urdu; a browser
// leaves them on the wrong side. marginStart and marginEnd are right on both.
describe('side margins', () => {
  // Node built-ins (the app's types don't include Node's).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { readdirSync, readFileSync, statSync } = require('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { join } = require('path');
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f: string) => {
      const p = join(dir, f);
      return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) && !dir.endsWith('__tests__') ? [p] : [];
    });

  it('are written as start and end, never left and right', () => {
    const found = files(join(process.cwd(), 'src')).flatMap((p) =>
      (readFileSync(p, 'utf8') as string)
        .split('\n')
        .flatMap((line, i) => (/\b(margin|padding)(Left|Right)\b|\bborder(Left|Right)(Width|Color)\b/.test(line) ? [`${p}:${i + 1}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
