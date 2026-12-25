import { tk } from '@/lib/i18n';

/**
 * Swatches users can pick for countdowns, habits, goals, plans and notes:
 * calm shades first, then bright ones. A picked colour never changes with the
 * app colour. Only append here: saved items keep the exact hex they picked.
 */
export const SWATCHES = [
  '#2F4F40', '#4A6B8A', '#8A5A44', '#B5873A', '#7A5C8E',
  '#A8554B', '#3F7C7A', '#5F6B4E', '#6B6660', '#22201D',
  '#E5484D', '#F76B15', '#F5B82E', '#30A46C', '#12A594',
  '#0090FF', '#3E63DD', '#8E4EC6', '#D6409F', '#E8577E',
];

export interface ThemeColors {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  /** Deep green: primary buttons, hero cards, selected states. */
  accent: string;
  accentText: string;
  accentSoft: string;
  /** Near-black "ink" used for strong selected pills. */
  ink: string;
  inkText: string;
  flame: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  tabBar: string;
  overlay: string;
  shadow: string;
  /** The "Next" tag. */
  tag: string;
  tagText: string;
  /** Top-of-screen glow: three gradient stops, fading into the background. */
  glow: [string, string, string];
  glowOpacity: number;
  /** Dot texture colour and strength over the glow. */
  dots: string;
  dotsOpacity: number;
}

export const light: ThemeColors = {
  bg: '#F8F7F3',
  surface: '#FFFFFF',
  surfaceAlt: '#F0EFE9',
  border: '#E5E3DB',
  text: '#1E1C19',
  textMuted: '#6F6C66',
  textFaint: '#ABA8A0',
  accent: '#2F4F40',
  accentText: '#FFFFFF',
  accentSoft: '#E8EEEA',
  ink: '#1E1C19',
  inkText: '#FFFFFF',
  flame: '#C8553D',
  danger: '#B4513E',
  dangerSoft: '#F6E4DF',
  success: '#3C7A5C',
  successSoft: '#E1EEE7',
  warning: '#A97B2F',
  warningSoft: '#F5ECD8',
  tabBar: 'rgba(251,250,247,0.8)',
  overlay: 'rgba(30,28,25,0.4)',
  shadow: 'rgba(30,28,25,0.07)',
  tag: '#2F4F40',
  tagText: '#FFFFFF',
  // Day: a whisper of green and faint dots, so the calm look stays calm.
  glow: ['#B9CFC2', '#DCE6DF', '#F8F7F3'],
  glowOpacity: 0.55,
  dots: '#2F4F40',
  dotsOpacity: 0.09,
};

export type FreeColor = 'forest' | 'ember' | 'electric' | 'violet' | 'mono';
export type PremiumColor = 'ruby' | 'ocean' | 'pine' | 'plum' | 'sunset' | 'graphite' | 'slate' | 'lavender';
export type NightColor = FreeColor | PremiumColor;

type AppColor = {
  label: string;
  glow: [string, string, string];
  accent: string;
  accentText: string;
  swatch: [string, string];
  day: { accent: string; glow: [string, string] };
  premium?: boolean;
  blurb?: string;
  /** The full palette, 900 → 50 (premium palettes). */
  shades?: string[];
};

/**
 * A premium palette from its six shades (900, 700, 500, 300, 100, 50).
 * Night: glow from 500 to 900, accent from 300 (or 500). Day: 700 accent over
 * a 100/50 tint.
 */
function palette(label: string, blurb: string, shades: [string, string, string, string, string, string], opts: { nightAccent?: 300 | 500; nightText?: string } = {}): AppColor {
  const [s900, s700, s500, s300, s100, s50] = shades;
  return {
    label,
    blurb,
    premium: true,
    shades,
    glow: [s500, s700, s900],
    accent: opts.nightAccent === 500 ? s500 : s300,
    accentText: opts.nightText ?? '#FFFFFF',
    swatch: [s300, s900],
    day: { accent: s700, glow: [s100, s50] },
  };
}

/**
 * App colour choices. Each has the night glow, and a UI colour ("accent") for
 * buttons, the timer ring, the active tab and checkmarks: the chosen colour
 * made just a little darker, never a different shade. Day mode gets a deeper
 * accent and a faint tint of the same colour.
 */
export const NIGHT_COLORS: Record<NightColor, AppColor> = {
  forest: { label: 'Forest', glow: ['#2F8A5F', '#155537', '#07170F'], accent: '#287A53', accentText: '#FFFFFF', swatch: ['#2F8A5F', '#06140D'], day: { accent: '#2F4F40', glow: ['#B9CFC2', '#DCE6DF'] } },
  ember: { label: 'Ember', glow: ['#FF3B1F', '#B5140C', '#2C0503'], accent: '#E0301A', accentText: '#FFFFFF', swatch: ['#FF3B1F', '#3A0604'], day: { accent: '#C42B18', glow: ['#F5C4BB', '#F9E2DD'] } },
  electric: { label: 'Electric', glow: ['#4F6BFF', '#2433E6', '#0B0F55'], accent: '#3F5BF0', accentText: '#FFFFFF', swatch: ['#4F6BFF', '#0B0F55'], day: { accent: '#2B3FD6', glow: ['#C6CEF9', '#E3E7FB'] } },
  violet: { label: 'Violet', glow: ['#A35BFF', '#6A22D6', '#24074F'], accent: '#9246F2', accentText: '#FFFFFF', swatch: ['#A35BFF', '#24074F'], day: { accent: '#7A30D9', glow: ['#DCC9F8', '#EEE4FB'] } },
  mono: { label: 'Mono', glow: ['#8A8A8A', '#3A3A3A', '#141414'], accent: '#C8C8C8', accentText: '#0B0B0B', swatch: ['#9A9A9A', '#141414'], day: { accent: '#1E1C19', glow: ['#D9D7D2', '#EBE9E4'] } },
  // Premium palettes
  ruby: palette(tk('Ruby Red'), tk('Bold and romantic'), ['#4A0010', '#800021', '#B3123B', '#E0436A', '#F59AB0', '#FFE4EA']),
  ocean: palette(tk('Ocean Teal'), tk('Fresh and futuristic'), ['#03314B', '#05668D', '#028090', '#00A896', '#02C39A', '#D8F8EF']),
  pine: palette(tk('Forest Green'), tk('Calm and natural'), ['#1B2E1F', '#2D4A32', '#4F7942', '#7FA66A', '#B9D4A3', '#EEF5E6']),
  plum: palette(tk('Royal Plum'), tk('Elegant and luxurious'), ['#2A0E33', '#4B1D5C', '#6E2C82', '#9B5BB0', '#CFA6DC', '#F4E9F7']),
  sunset: palette(tk('Sunset Orange'), tk('Warm and full of energy'), ['#3D1308', '#9A2E10', '#E2541F', '#F78B3D', '#FFC27A', '#FFF1DC']),
  graphite: palette(tk('Monochrome'), tk('Timeless and minimal'), ['#111114', '#2E2E33', '#5A5A63', '#9A9AA3', '#D4D4D9', '#F6F6F4'], { nightText: '#111114' }),
  slate: palette(tk('Slate Blue'), tk('Sleek and professional'), ['#0F172A', '#1E3A5F', '#2F5D8A', '#5B8DBE', '#A7C4E0', '#EAF2FA']),
  lavender: palette(tk('Soft Lavender'), tk('Soft and soothing'), ['#2E2A5C', '#4B4A9C', '#7A7FD6', '#A9B0F0', '#D3D8FA', '#F2F4FF'], { nightAccent: 500 }),
};

export const FREE_COLORS = (Object.keys(NIGHT_COLORS) as NightColor[]).filter((k) => !NIGHT_COLORS[k].premium);
export const PREMIUM_COLORS = (Object.keys(NIGHT_COLORS) as NightColor[]).filter((k) => NIGHT_COLORS[k].premium);

export type DayBackground = 'paper' | 'sand' | 'latte' | 'peach' | 'blush';
/** 'jet' was removed (too close to Black); anyone on it now gets Black (see darkFor and safeSettings). */
export type NightBackground = 'black' | 'matte' | 'navy';

/** Day backgrounds: from bright paper to a soft beige that's easier on the eyes. */
export const DAY_BACKGROUNDS: Record<DayBackground, { label: string; bg: string; surface: string; surfaceAlt: string; border: string }> = {
  paper: { label: 'Paper', bg: '#F8F7F3', surface: '#FFFFFF', surfaceAlt: '#F0EFE9', border: '#E5E3DB' },
  sand: { label: 'Sand', bg: '#EFE3CE', surface: '#FAF4EA', surfaceAlt: '#E6D7BF', border: '#DBCBB0' },
  latte: { label: 'Latte', bg: '#E4D4BC', surface: '#F4ECDF', surfaceAlt: '#D8C5A9', border: '#CCB696' },
  peach: { label: 'Peach', bg: '#FAE3DD', surface: '#FFF8F5', surfaceAlt: '#F4D6CE', border: '#ECCAC1' },
  blush: { label: 'Blush', bg: '#F9E1E6', surface: '#FFF6F8', surfaceAlt: '#F3D3DB', border: '#EBC8D1' },
};

/**
 * Night backgrounds: pitch black, a soft matte black, or navy.
 * A background with its own `shade` (Navy) uses it in place of the app colour
 * glow: lighter at the top, fading to deep midnight, like the shaded widgets.
 */
export const NIGHT_BACKGROUNDS: Record<NightBackground, { label: string; bg: string; surface: string; surfaceAlt: string; border: string; tabBar: string; shade?: [string, string, string] }> = {
  // Pitch black (what Jet was), so anyone moved from Jet sees no change.
  black: { label: 'Black', bg: '#000000', surface: '#0E0E0E', surfaceAlt: '#181818', border: '#1E1E1E', tabBar: 'rgba(22,22,22,0.8)' },
  matte: { label: 'Matte', bg: '#0E0E0D', surface: '#1A1A19', surfaceAlt: '#232322', border: '#2B2B2A', tabBar: 'rgba(36,36,35,0.8)' },
  // The Streak widget's navy (#13243F), shaded.
  navy: { label: tk('Navy'), bg: '#0A1222', surface: '#1A2944', surfaceAlt: '#233553', border: '#2B3E5F', tabBar: 'rgba(26,41,68,0.86)', shade: ['#2E3F5E', '#17253F', '#0D182B'] },
};

// ---------- Custom colour ----------

function hexToHsl(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const hue = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [hue * 60, sat, l];
}

export function hslToHex(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('');
}

/** WCAG relative luminance of a #RRGGBB colour. */
function luminance(hex: string) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two #RRGGBB colours (1 to 21). */
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Button text for an accent: white unless the accent is too light for it. */
function accentTextOn(bg: string) {
  return contrast(bg, '#FFFFFF') >= 3 ? '#FFFFFF' : '#0B0B0B';
}

/**
 * Build a full app colour (glow, accents, day tint) from any colour.
 * The picked lightness is kept, so deep, mid and light shades of one hue
 * look clearly different. Text on buttons switches to dark on light shades,
 * and day mode darkens the accent only as far as it needs to stay readable
 * on a light background, keeping the shades in the same order.
 */
export function customColor(hex: string): AppColor {
  const [h, s, l] = hexToHsl(/^#[0-9a-f]{6}$/i.test(hex) ? hex : '#2F8A5F');
  const grey = s < 0.1;
  const sat = grey ? 0 : Math.max(0.45, s);
  // How light the pick is, from 0 (deepest) to 1 (lightest).
  const shade = grey ? clamp((l - 0.08) / 0.6, 0, 1) : clamp((l - 0.3) / 0.4, 0, 1);

  // Night: the accent is the picked shade itself, kept off pure black and white.
  const nightL = grey ? 0.45 + 0.4 * shade : clamp(l, 0.3, 0.7);
  const accent = hslToHex(h, sat, nightL);
  const glowTop = grey ? 0.3 + 0.35 * shade : clamp(l, 0.32, 0.68);

  // Day: find the lightest version of this hue that white text and the page can
  // still read (contrast 4.5), then go deeper for deeper picks.
  let maxDayL = grey ? 0.45 : 0.6;
  while (maxDayL > 0.15 && contrast(hslToHex(h, sat, maxDayL), '#FFFFFF') < 4.5) maxDayL -= 0.01;
  const dayL = maxDayL * (0.5 + 0.5 * shade);
  const dayTint = 0.74 + 0.12 * shade;

  return {
    label: 'Custom',
    glow: [hslToHex(h, sat, glowTop), hslToHex(h, sat, glowTop * 0.62), hslToHex(h, sat, 0.09)] as [string, string, string],
    accent,
    accentText: accentTextOn(accent),
    swatch: [hslToHex(h, sat, glowTop), hslToHex(h, sat, 0.1)] as [string, string],
    day: { accent: hslToHex(h, sat, dayL), glow: [hslToHex(h, sat * 0.6, dayTint), hslToHex(h, sat * 0.5, (dayTint + 1) / 2 - 0.02)] as [string, string] },
  };
}

export function colorFor(choice: string, custom?: string) {
  if (choice === 'custom') return customColor(custom ?? '#2F8A5F');
  return NIGHT_COLORS[choice as NightColor] ?? NIGHT_COLORS.forest;
}

/** Day mode with the chosen app colour and background. */
export function lightFor(choice: string, custom?: string, bgChoice: DayBackground = 'paper'): ThemeColors {
  const d = colorFor(choice, custom).day;
  // Linen was replaced by Peach.
  const b = DAY_BACKGROUNDS[(bgChoice as string) === 'linen' ? 'peach' : bgChoice] ?? DAY_BACKGROUNDS.paper;
  return {
    ...light,
    bg: b.bg,
    surface: b.surface,
    surfaceAlt: b.surfaceAlt,
    border: b.border,
    tabBar: hexAlpha(b.surface, 0.82),
    accent: d.accent,
    accentSoft: hexAlpha(d.accent, 0.12),
    success: d.accent,
    successSoft: hexAlpha(d.accent, 0.12),
    tag: d.accent,
    glow: [d.glow[0], d.glow[1], b.bg],
    dots: d.accent,
  };
}

/** Night mode: dark background, dark cards, and the chosen glow colour. */
export function darkFor(choice: string, custom?: string, bgChoice: NightBackground = 'black'): ThemeColors {
  const n = colorFor(choice, custom);
  // A background this build doesn't have (e.g. the old Jet) shows as Black.
  const b = NIGHT_BACKGROUNDS[bgChoice] ?? NIGHT_BACKGROUNDS.black;
  return {
    bg: b.bg,
    surface: b.surface,
    surfaceAlt: b.surfaceAlt,
    border: b.border,
    text: '#F4F3EE',
    textMuted: 'rgba(244,243,238,0.62)',
    textFaint: 'rgba(244,243,238,0.36)',
    accent: n.accent,
    accentText: n.accentText,
    accentSoft: hexAlpha(n.accent, 0.22),
    ink: '#F4F3EE',
    inkText: b.bg,
    flame: '#FF8A5C',
    danger: '#FF7A66',
    dangerSoft: '#2A1210',
    // "Done" follows the chosen colour instead of always being green.
    success: n.accent,
    successSoft: hexAlpha(n.accent, 0.18),
    warning: '#F2C14E',
    warningSoft: '#2A2210',
    tabBar: b.tabBar,
    overlay: 'rgba(0,0,0,0.65)',
    shadow: 'rgba(0,0,0,0.5)',
    tag: '#C8FF3D',
    tagText: '#0B0B0B',
    glow: b.shade ?? n.glow,
    glowOpacity: 1,
    dots: '#FFFFFF',
    dotsOpacity: 0.2,
  };
}

/** '#RRGGBB' + alpha → rgba(). */
export function hexAlpha(hex: string, a: number) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r},${g},${b},${a})`;
}

export const dark = darkFor('forest');

/** Text colour that reads well on a solid fill of `hex` (white on most colours, dark on pale ones). */
export function textOn(hex: string) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.45 ? '#1E1C19' : '#FFFFFF';
}

/** The first swatch (Forest green). */
export const DEFAULT_ITEM_COLOR = '#2F4F40';

/**
 * An item colour as shown. Every picked colour stays fixed when the app colour
 * changes. The Forest swatch is the one stored colour that differs by day and
 * night (deep by day, brighter at night), exactly as it looked under the Forest
 * app colour, so existing items keep their look. Items with no colour use the
 * app colour; callers handle that case themselves.
 */
export function itemColor(hex: string, dark: boolean) {
  if (hex.toLowerCase() !== DEFAULT_ITEM_COLOR.toLowerCase()) return hex;
  return dark ? NIGHT_COLORS.forest.accent : NIGHT_COLORS.forest.day.accent;
}

/** A soft wash of `tint` over `base` (both '#RRGGBB'), as a solid colour. */
export function wash(base: string, tint: string, amount: number) {
  const rgb = (hex: string) => {
    const h = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  };
  if (!/^#[0-9a-f]{6}$/i.test(base) || !/^#[0-9a-f]{6}$/i.test(tint)) return base;
  const [a, b] = [rgb(base), rgb(tint)];
  return `#${a.map((v, i) => Math.round(v + (b[i] - v) * amount).toString(16).padStart(2, '0')).join('')}`;
}
