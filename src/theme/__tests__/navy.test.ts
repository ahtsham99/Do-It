import { describe, expect, it } from '@jest/globals';

import { NIGHT_BACKGROUNDS, darkFor } from '../colors';

describe('Navy night background', () => {
  it('uses its own navy shade instead of the app colour glow', () => {
    const c = darkFor('ember', undefined, 'navy');
    expect(c.bg).toBe(NIGHT_BACKGROUNDS.navy.bg);
    expect(c.glow).toEqual(NIGHT_BACKGROUNDS.navy.shade);
    // The app colour still drives buttons and ticks.
    expect(c.accent).toBe(darkFor('ember', undefined, 'black').accent);
  });

  it('leaves the other night backgrounds on the app colour glow', () => {
    expect(darkFor('ember', undefined, 'matte').glow).toEqual(darkFor('ember').glow);
  });
});
