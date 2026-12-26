import { describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';

import { useLinkParams } from '../useLinkParams';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: (id: string) => any;
declare const __dirname: string;
const { readdirSync, readFileSync, statSync } = require('fs') as {
  readdirSync: (dir: string) => string[];
  readFileSync: (file: string, enc: 'utf8') => string;
  statSync: (path: string) => { isDirectory: () => boolean };
};

const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (el: ReactElement) => string }>('react-dom/server');
let mockLink: Record<string, string | string[]> = {};
jest.mock('expo-router', () => ({ useLocalSearchParams: () => mockLink }));

/** What a page gets from a link. */
function open(link: typeof mockLink) {
  mockLink = link;
  let got: Record<string, string | undefined> = {};
  function Page() {
    got = useLinkParams();
    return null;
  }
  renderToStaticMarkup(<Page />);
  return got;
}

describe('what a link asks for', () => {
  it('arrives as it was written', () => {
    expect(open({ title: 'Gym', time: '07:00' })).toEqual({ title: 'Gym', time: '07:00' });
  });

  // "?title=a&title=b" gives a list, and a page that expected words went blank.
  it('is always one piece of text, also when a link says it twice', () => {
    expect(open({ title: ['a', 'b'], date: ['2026-01-01', 'x'], none: [] })).toEqual({ title: 'a', date: '2026-01-01', none: undefined });
  });

  it('is read this way by every page', () => {
    const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (f === '__tests__' ? [] : statSync(`${dir}/${f}`).isDirectory() ? files(`${dir}/${f}`) : [`${dir}/${f}`]));
    const src = `${__dirname}/../..`;
    const direct = files(src).filter((f) => /use(Local|Global)SearchParams/.test(readFileSync(f, 'utf8')));
    expect(direct.map((f) => f.slice(src.length + 1))).toEqual(['hooks/useLinkParams.ts']);
  });
});
