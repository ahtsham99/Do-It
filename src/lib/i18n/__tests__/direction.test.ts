import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { I18nManager, Platform } from 'react-native';

import { applyLanguage, fieldStart, resolveVariant, screenLeft, scrollX, scrolledX, textStart } from '../index';

const on = (os: 'ios' | 'web', language: string) => {
  jest.replaceProperty(Platform, 'OS', os);
  // On the phone the layout follows I18nManager (it changes with a restart), in a browser the language.
  jest.replaceProperty(I18nManager, 'isRTL', language === 'ar' || language === 'ur');
  applyLanguage(resolveVariant(language), false);
};

// A list 900 wide, seen 400 at a time: it can scroll 500.
const scroll = (x: number) => ({ contentOffset: { x }, contentSize: { width: 900 }, layoutMeasurement: { width: 400 } });

afterEach(() => {
  jest.restoreAllMocks();
  applyLanguage(resolveVariant('en-GB'), false);
});

describe('right-to-left placement', () => {
  it('changes nothing left-to-right', () => {
    for (const os of ['ios', 'web'] as const) {
      on(os, 'en-GB');
      expect(scrollX(120, 500)).toBe(120);
      expect(scrolledX(scroll(120))).toBe(120);
      expect(screenLeft(40)).toEqual({ left: 40 });
      expect(textStart()).toBeNull();
      expect(fieldStart()).toBeNull();
    }
  });

  it('counts sideways scrolling the way each one does', () => {
    // A browser counts down from 0.
    on('web', 'ar');
    expect(scrollX(120, 500)).toBe(-120);
    expect(scrolledX(scroll(-120))).toBe(120);
    // iPhone counts from the left edge, so the start of the list is as far as it goes.
    on('ios', 'ar');
    expect(scrollX(0, 500)).toBe(500);
    expect(scrollX(120, 500)).toBe(380);
    expect(scrolledX(scroll(500))).toBe(0);
    expect(scrolledX(scroll(380))).toBe(120);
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

  it('starts text fields on the right on iPhone too', () => {
    on('ios', 'ur');
    expect(fieldStart()).toEqual({ textAlign: 'right' });
    // In a browser the page's own styles do it.
    on('web', 'ur');
    expect(fieldStart()).toBeNull();
  });
});

describe('in the code', () => {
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

  const lines = (test: RegExp) =>
    files(join(process.cwd(), 'src')).flatMap((p) =>
      (readFileSync(p, 'utf8') as string).split('\n').flatMap((line, i) => (test.test(line) ? [`${p.split('/src/')[1]}:${i + 1}`] : [])),
    );

  // iPhone turns marginLeft and friends round by itself in Arabic and Urdu; a browser
  // leaves them on the wrong side. marginStart and marginEnd are right on both.
  it('writes side margins as start and end, never left and right', () => {
    expect(lines(/\b(margin|padding)(Left|Right)\b|\bborder(Left|Right)(Width|Color)\b/)).toEqual([]);
  });

  it('takes text fields from components/ui, which starts them on the right side', () => {
    const own = lines(/import .*\bTextInput\b(?!Props).* from 'react-native'/);
    expect(own.map((at) => at.replace(/:\d+$/, ''))).toEqual(['components/ui/TextInput.tsx']);
  });
});
