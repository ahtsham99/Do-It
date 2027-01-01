import { describe, expect, it } from '@jest/globals';

import { APPLE_RED, DAY_BACKGROUNDS, NIGHT_BACKGROUNDS, NIGHT_COLORS, darkFor, hslToHex, lightFor, wash, type DayBackground, type NightBackground, type ThemeColors } from '../colors';

// Small text needs 4.5:1 against what's behind it, icons and outlines 3:1 (WCAG AA).
const TEXT = 4.5;
const SHAPE = 3;

const APP_COLORS: [string, string | undefined][] = [
  ...Object.keys(NIGHT_COLORS).map((k) => [k, undefined] as [string, undefined]),
  // Hard picks from "Your colour": very deep, very pale, pure yellow.
  ...[hslToHex(225, 0.72, 0.38), hslToHex(60, 0.72, 0.5), hslToHex(330, 0.72, 0.62), '#1E1C19', '#A8A49D'].map((h) => ['custom', h] as [string, string]),
];
const LOOKS: [string, (color: string, custom?: string) => ThemeColors][] = [
  ...(Object.keys(DAY_BACKGROUNDS) as DayBackground[]).map((b) => [b, (n: string, h?: string) => lightFor(n, h, b)] as [string, (n: string, h?: string) => ThemeColors]),
  ...(Object.keys(NIGHT_BACKGROUNDS) as NightBackground[]).map((b) => [b, (n: string, h?: string) => darkFor(n, h, b)] as [string, (n: string, h?: string) => ThemeColors]),
];

function lum(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** A colour as it looks on `under`: rgba() shows some of what's behind it. */
function shown(color: string, under: string) {
  const m = color.match(/^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/);
  if (!m) return color;
  const solid = `#${[m[1], m[2], m[3]].map((v) => Number(v).toString(16).padStart(2, '0')).join('')}`;
  return wash(under, solid, Number(m[4]));
}
function contrast(color: string, under: string) {
  const [x, y] = [lum(shown(color, under)), lum(under)].sort((a, b) => b - a);
  return (x + 0.05) / (y + 0.05);
}

describe.each(LOOKS)('%s background', (name, look) => {
  const c = look('forest');

  it('keeps quiet text readable on the page, on cards and on tinted cards', () => {
    for (const under of [c.bg, c.surface, c.surfaceAlt]) {
      expect(contrast(c.textMuted, under)).toBeGreaterThanOrEqual(TEXT);
      expect(contrast(c.textFaint, under)).toBeGreaterThanOrEqual(TEXT);
    }
    // Two different greys, or the quieter one says nothing.
    expect(contrast(c.textMuted, c.surface)).toBeGreaterThan(contrast(c.textFaint, c.surface));
  });

  it('keeps empty tick circles and quiet icons visible', () => {
    for (const under of [c.bg, c.surface]) expect(contrast(c.outline, under)).toBeGreaterThanOrEqual(SHAPE);
  });

  it('lifts the picked part of a switch off its track', () => {
    expect(contrast(c.text, c.picked)).toBeGreaterThanOrEqual(TEXT);
    // By day the track is a shade darker than the card; at night the picked part is clearly lighter.
    expect(contrast(c.picked, c.surfaceAlt)).toBeGreaterThan(name in NIGHT_BACKGROUNDS ? 1.4 : 1.1);
    expect(lum(c.picked)).toBeGreaterThan(lum(c.surfaceAlt));
  });

  it('keeps warnings readable', () => {
    for (const under of [c.bg, c.surface, c.dangerSoft]) expect(contrast(c.danger, under)).toBeGreaterThanOrEqual(TEXT);
    for (const under of [c.bg, c.surface]) expect(contrast(c.warning, under)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(APP_COLORS)('keeps links and the open tab readable in %s %s', (color, custom) => {
    const t = look(color, custom);
    // Also on a soft tint of the same colour, like the chips under the add field.
    for (const under of [t.bg, t.surface, shown(t.accentSoft, t.surface)]) expect(contrast(t.accentInk, under)).toBeGreaterThanOrEqual(TEXT);
  });

  it.each(APP_COLORS)('keeps sentences readable on a block of %s %s', (color, custom) => {
    const t = look(color, custom);
    expect(contrast(t.accentBlockText, t.accentBlock)).toBeGreaterThanOrEqual(TEXT);
  });
});

describe('the app colour', () => {
  it('stays exactly as picked on buttons, and as text by day where it already reads', () => {
    expect(darkFor('forest').accent).toBe(NIGHT_COLORS.forest.accent);
    expect(lightFor('forest').accentInk).toBe(NIGHT_COLORS.forest.day.accent);
  });
});

describe('Apple’s red', () => {
  // The words on it are big and bold, and white as on Apple's own buttons. It's too light for white small print.
  it.each(Object.values(APPLE_RED))('keeps white words readable on %s', (red) => {
    expect(contrast('#FFFFFF', red)).toBeGreaterThanOrEqual(SHAPE);
  });
});
