import { afterEach, describe, expect, it, jest } from '@jest/globals';

import { clearSpotlight, getSpotlight, isSpotlit, spotlight, subscribeSpotlight } from '../spotlight';

describe('spotlight', () => {
  afterEach(() => clearSpotlight());

  it('matches only the same plan on the same day', () => {
    spotlight({ kind: 'task', id: 'a', day: '2026-12-07' });
    const s = getSpotlight();
    expect(isSpotlit(s, { kind: 'task', id: 'a', day: '2026-12-07' })).toBe(true);
    expect(isSpotlit(s, { kind: 'task', id: 'a', day: '2026-12-08' })).toBe(false);
    expect(isSpotlit(s, { kind: 'task', id: 'b', day: '2026-12-07' })).toBe(false);
    expect(isSpotlit(s, { kind: 'reminder', id: 'a' })).toBe(false);
  });

  it('tells listeners and only clears the one it was given', () => {
    const seen = jest.fn();
    const off = subscribeSpotlight(seen);
    spotlight({ kind: 'reminder', id: 'r1' });
    const first = getSpotlight()!.seq;
    spotlight({ kind: 'reminder', id: 'r2' });
    clearSpotlight(first);
    expect(getSpotlight()).toMatchObject({ id: 'r2' });
    expect(seen).toHaveBeenCalledTimes(2);
    off();
  });

  it('drops a request nobody picked up', () => {
    const now = jest.spyOn(Date, 'now').mockReturnValue(1_000);
    spotlight({ kind: 'reminder', id: 'r1' });
    now.mockReturnValue(1_000 + 20_000);
    expect(getSpotlight()).toBeNull();
    now.mockRestore();
  });
});
