import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import { getState, setState } from '@/store/store';
import { DEFAULT_SETTINGS, type Settings } from '@/store/types';

import type { IconShortcut } from '../../../../modules/icon-shortcuts/src/IconShortcutsModule';
import { iconShortcuts } from '../iconShortcuts';
import { IconShortcutsSync } from '../IconShortcutsSync';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: (id: string) => any;
declare const __dirname: string;
const { existsSync, readFileSync } = require('fs') as { existsSync: (path: string) => boolean; readFileSync: (file: string, enc: 'utf8') => string };
const { join } = require('path') as { join: (...p: string[]) => string };
const APP = join(__dirname, '../../../app');

/** What holding the icon would show. */
let mockMenu: IconShortcut[] | null = null;
jest.mock('../../../../modules/icon-shortcuts/src/IconShortcutsModule', () => ({ setIconShortcuts: async (list: IconShortcut[]) => void (mockMenu = list) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const set = (settings: Partial<Settings>) => setState((s) => ({ settings: { ...s.settings, ...settings } }));

describe('the menu on the app icon', () => {
  it('has the four things iPhone has room for', () => {
    expect(iconShortcuts(25).map((s) => s.title)).toEqual(['New plan', 'New habit', 'New note', 'Start timer']);
  });

  it('opens pages that exist, straight away', () => {
    for (const { link } of iconShortcuts(25)) {
      const page = /^doit:\/\/\/(\w+)\?/.exec(link)![1];
      expect([page, existsSync(join(APP, `${page}.tsx`)) || existsSync(join(APP, '(tabs)', `${page}.tsx`))]).toEqual([page, true]);
      // Skips the opening logo (OpeningIntro).
      expect(link).toMatch(/[?&]quick=1$/);
    }
  });

  it('has the keyboard up on a new plan, habit and note', () => {
    for (const page of ['task', 'habit', 'note']) {
      const source = readFileSync(join(APP, `${page}.tsx`), 'utf8');
      expect([page, /useLinkParams<[^>]*'quick'/.test(source), /quick === '1'/.test(source)]).toEqual([page, true, true]);
    }
  });

  it.each([
    [25, '25 min'],
    [90, '1h 30m'],
  ])('says how long the timer it starts is (%i minutes)', (minutes, words) => {
    const timer = iconShortcuts(minutes).at(-1)!;
    expect(timer.subtitle).toBe(words);
    expect(timer.link).toContain(`start=${minutes}&`);
  });
});

describe('keeping it up to date', () => {
  let root: ReturnType<typeof createRoot>;
  const shown = () => mockMenu?.map((s) => [s.title, s.subtitle].filter(Boolean).join(' · '));

  beforeEach(async () => {
    mockMenu = null;
    setState(() => ({ settings: { ...DEFAULT_SETTINGS } }));
    root = createRoot();
    await act(async () => root.render(<IconShortcutsSync />));
  });
  afterEach(() => act(async () => root.unmount()));

  it('is empty until setup is done, and again after erasing everything', async () => {
    expect(getState().settings.onboarded).toBe(false);
    expect(shown()).toEqual([]);
    await act(async () => set({ onboarded: true }));
    expect(shown()).toHaveLength(4);
    await act(async () => set({ onboarded: false }));
    expect(shown()).toEqual([]);
  });

  it('follows your usual focus length', async () => {
    await act(async () => set({ onboarded: true }));
    expect(shown()).toContain('Start timer · 25 min');
    await act(async () => set({ focusMinutes: 50 }));
    expect(shown()).toContain('Start timer · 50 min');
  });
});
