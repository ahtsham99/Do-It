import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import { markIntroDone, markWelcomeReady, whenIntroDone } from '@/features/intro/welcomeReady';

import { eraseCoverArrived, eraseEverything, useEraseCover } from '../erase';

/** What happened, in order. */
let mockSteps: string[] = [];
let mockErase: () => Promise<void> = async () => {};
let mockPages = true;
jest.mock('@/store/store', () => ({
  resetAll: async () => {
    mockSteps.push('erase');
    await mockErase();
  },
}));
jest.mock('@/lib/i18n', () => ({ deviceVariant: () => ({ lang: 'ar' }), loadLanguage: async (lang: string) => void mockSteps.push(`load ${lang}`) }));
jest.mock('expo-linking', () => ({ clearInitialURL: () => void mockSteps.push('forget the link') }));
jest.mock('expo-router', () => ({ router: { canDismiss: () => mockPages, dismissAll: () => void mockSteps.push('close the pages') } }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Stands in for EraseCover. */
function Cover() {
  const cover = useEraseCover();
  if (cover !== (mockSteps.findLast((s) => s.startsWith('cover'))?.slice(6) ?? null)) mockSteps.push(`cover ${cover}`);
  return null;
}

let root: ReturnType<typeof createRoot>;
const coverArrives = () => act(async () => eraseCoverArrived());
const welcomeIsDrawn = () => act(async () => markWelcomeReady());

beforeEach(async () => {
  jest.useFakeTimers();
  mockSteps = [];
  mockErase = async () => {};
  mockPages = true;
  root = createRoot();
  await act(async () => root.render(<Cover />));
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.restoreAllMocks();
  jest.useRealTimers();
});

describe('Erase everything', () => {
  it('covers the app, erases, closes the pages and only then shows the welcome screen', async () => {
    let erased: boolean | undefined;
    await act(async () => void eraseEverything().then((ok) => (erased = ok)));
    // Nothing is touched while the page underneath can still be seen.
    expect(mockSteps).toEqual(['cover in']);
    await coverArrives();
    expect(mockSteps).toEqual(['cover in', 'load ar', 'erase', 'forget the link', 'close the pages']);
    await welcomeIsDrawn();
    expect(mockSteps.at(-1)).toBe('cover out');
    expect(erased).toBeUndefined();
    await coverArrives();
    expect(mockSteps.at(-1)).toBe('cover null');
    expect(erased).toBe(true);
  });

  it('waits for the welcome screen each time, not just the first', async () => {
    markWelcomeReady();
    await act(async () => void eraseEverything());
    await coverArrives();
    expect(mockSteps.at(-1)).toBe('close the pages');
    await welcomeIsDrawn();
    await coverArrives();
    expect(mockSteps.at(-1)).toBe('cover null');
  });

  it('goes on if the cover or the welcome screen never answers', async () => {
    let erased: boolean | undefined;
    await act(async () => void eraseEverything().then((ok) => (erased = ok)));
    for (let i = 0; i < 3; i++) await act(async () => jest.advanceTimersByTimeAsync(3000));
    expect(mockSteps).toEqual(['cover in', 'load ar', 'erase', 'forget the link', 'close the pages', 'cover out', 'cover null']);
    expect(erased).toBe(true);
  });

  it('closes no page if none is open over the tabs', async () => {
    mockPages = false;
    await act(async () => void eraseEverything());
    await coverArrives();
    expect(mockSteps).not.toContain('close the pages');
    await welcomeIsDrawn();
    await coverArrives();
    expect(mockSteps.at(-1)).toBe('cover null');
  });

  it('shows the page again, still open, if the data could not be erased', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    mockErase = () => Promise.reject(new Error('locked'));
    let erased: boolean | undefined;
    await act(async () => void eraseEverything().then((ok) => (erased = ok)));
    await coverArrives();
    expect(mockSteps.slice(-2)).toEqual(['erase', 'cover out']);
    await coverArrives();
    expect(mockSteps.at(-1)).toBe('cover null');
    expect(mockSteps).not.toContain('close the pages');
    expect(erased).toBe(false);
  });

  it('erases once, however often it is asked', async () => {
    await act(async () => void eraseEverything());
    await act(async () => void eraseEverything());
    await coverArrives();
    await act(async () => void eraseEverything());
    await welcomeIsDrawn();
    await coverArrives();
    expect(mockSteps.filter((s) => s === 'erase')).toHaveLength(1);
  });

  // "Welcome back" (a copy found in iCloud) waits for the opening logo. It mustn't pop up over this cover either.
  it('keeps questions for the welcome screen back until the cover has gone', async () => {
    markIntroDone();
    let free = false;
    await act(async () => void eraseEverything());
    void whenIntroDone().then(() => (free = true));
    await coverArrives();
    await welcomeIsDrawn();
    expect(free).toBe(false);
    await coverArrives();
    expect(free).toBe(true);
  });
});
