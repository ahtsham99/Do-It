import { describe, expect, it } from '@jest/globals';

import { customColor, hslToHex } from '../colors';

// Same palette as the "Your colour" sheet.
const HUES = [0, 25, 45, 60, 100, 145, 175, 200, 225, 260, 290, 330];
const SHADES = [0.38, 0.5, 0.62];
const GREYS = ['#1E1C19', '#4A4744', '#7A7772', '#A8A49D'];

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe('customColor shades', () => {
  it.each(HUES)('gives each shade of hue %i its own night and day colours', (h) => {
    const picks = SHADES.map((l) => customColor(hslToHex(h, 0.72, l)));
    expect(new Set(picks.map((p) => p.accent)).size).toBe(3);
    expect(new Set(picks.map((p) => p.day.accent)).size).toBe(3);
    // Lighter picks stay lighter.
    for (let i = 1; i < 3; i++) {
      expect(lum(picks[i].accent)).toBeGreaterThan(lum(picks[i - 1].accent));
      expect(lum(picks[i].day.accent)).toBeGreaterThan(lum(picks[i - 1].day.accent));
    }
  });

  it.each([...HUES.flatMap((h) => SHADES.map((l) => hslToHex(h, 0.72, l))), ...GREYS])('keeps text readable for %s', (hex) => {
    const p = customColor(hex);
    expect(contrast(p.accent, p.accentText)).toBeGreaterThanOrEqual(3);
    // Day accent carries white button text and shows as text on a light page.
    expect(contrast(p.day.accent, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);
  });

  it('gives each grey its own colours', () => {
    const picks = GREYS.map(customColor);
    expect(new Set(picks.map((p) => p.accent)).size).toBe(4);
    expect(new Set(picks.map((p) => p.day.accent)).size).toBe(4);
  });
});
