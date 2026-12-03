import { describe, expect, it } from '@jest/globals';

import { DEFAULT_ITEM_COLOR, NIGHT_COLORS, SWATCHES, itemColor } from '../colors';

describe('itemColor', () => {
  it('keeps picked colours as they are', () => {
    for (const hex of SWATCHES.slice(1)) {
      expect(itemColor(hex, true)).toBe(hex);
      expect(itemColor(hex, false)).toBe(hex);
    }
    expect(itemColor(NIGHT_COLORS.ruby.shades![2], true)).toBe(NIGHT_COLORS.ruby.shades![2]);
  });

  it('shows the Forest swatch as Forest green, whatever the app colour', () => {
    expect(itemColor(DEFAULT_ITEM_COLOR, true)).toBe(NIGHT_COLORS.forest.accent);
    expect(itemColor(DEFAULT_ITEM_COLOR.toLowerCase(), false)).toBe(NIGHT_COLORS.forest.day.accent);
  });
});
