import { entitlementsFor } from '@/lib/premium';
import type { Settings } from '@/store/types';
import { NIGHT_COLORS, colorFor, darkFor, lightFor, textOn, type DayBackground, type NightBackground, type NightColor } from '@/theme/colors';

/*
 * The app's look, handed to the widgets. Widgets run in their own small
 * runtime and can't read the app's settings, so the app works out every
 * colour here and sends them along with the widget's data. Plain #RRGGBB or
 * #RRGGBBAA strings only, which SwiftUI reads directly.
 */

/** One set of widget colours (day or night). */
export interface WidgetPalette {
  /** Widget background. */
  bg: string;
  /** Rows, chips and buttons that sit on the background. */
  card: string;
  text: string;
  muted: string;
  /** Lines, empty circles, the unfilled part of bars. */
  faint: string;
  /** The app colour: ticks, buttons, the big numbers. */
  accent: string;
  /** Text on a solid accent fill. */
  onAccent: string;
  flame: string;
  /**
   * Shaded finish: the background as a soft diagonal gradient (lighter top
   * left, deeper bottom right) instead of a flat fill. Missing = flat.
   */
  shade?: [string, string, string];
}

export interface WidgetTheme {
  /** Follow the phone, or the light/dark choice made in the app. */
  mode: 'system' | 'light' | 'dark';
  light: WidgetPalette;
  dark: WidgetPalette;
  /** "Full colour": the whole widget is the app colour. */
  filled: boolean;
  /** Font family registered in the widget extension (Modern = Inter). '' = the phone's font. */
  font: string;
  /** The Streak widget's own look (shaded navy), day and night. Missing = like the others. */
  streak?: WidgetPalette;
}

/** Shaded navy for the Streak widget (sham's pick, 2026-12-16). */
const STREAK_NAVY: WidgetPalette = {
  bg: '#22304A',
  card: '#FFFFFF1F',
  text: '#FFFFFF',
  muted: '#FFFFFFB3',
  faint: '#FFFFFF2E',
  accent: '#FF7A45',
  onAccent: '#FFFFFF',
  flame: '#FF8A5C',
  shade: ['#3A4A5E', '#22304A', '#141C2C'],
};

/** Mix a #RRGGBB colour toward another by k (0–1). */
function mix(hex: string, to: string, k: number) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(to.slice(i, i + 2), 16));
  return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** Lighter top left, the colour itself, deeper bottom right. */
function shadeOf(bg: string): [string, string, string] {
  return [mix(bg, '#FFFFFF', 0.14), bg, mix(bg, '#000000', 0.4)];
}

/** #RRGGBB + alpha (0–1) → #RRGGBBAA. */
function alpha(hex: string, a: number) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  return hex + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0').toUpperCase();
}

/** The app colour the person can actually use (a premium one needs Premium, as in the app). */
function appColor(settings: Settings): string {
  const saved = settings.nightColor;
  const locked = saved !== 'custom' && NIGHT_COLORS[saved as NightColor]?.premium && !entitlementsFor(settings.plan).has('themes');
  return locked ? 'forest' : saved;
}

function plain(settings: Settings): { light: WidgetPalette; dark: WidgetPalette } {
  const choice = appColor(settings);
  const day = lightFor(choice, settings.customColor, settings.dayBackground as DayBackground);
  const night = darkFor(choice, settings.customColor, settings.nightBackground as NightBackground);
  return {
    light: {
      bg: day.bg,
      card: day.surface,
      text: day.text,
      muted: day.textMuted,
      faint: day.border,
      accent: day.accent,
      onAccent: textOn(day.accent),
      flame: day.flame,
    },
    dark: {
      bg: night.surface,
      card: night.surfaceAlt,
      text: night.text,
      muted: alpha(night.text, 0.62),
      faint: alpha(night.text, 0.16),
      accent: night.accent,
      onAccent: night.accentText,
      flame: night.flame,
    },
  };
}

/** Full colour: day uses the deep app colour, night the darker glow shade. */
function filled(settings: Settings): { light: WidgetPalette; dark: WidgetPalette } {
  const choice = appColor(settings);
  const c = colorFor(choice, settings.customColor);
  const make = (bg: string): WidgetPalette => {
    const ink = textOn(bg);
    const light = ink === '#FFFFFF';
    return {
      bg,
      card: alpha(light ? '#FFFFFF' : '#000000', light ? 0.16 : 0.1),
      text: ink,
      muted: alpha(ink, 0.72),
      faint: alpha(ink, 0.28),
      accent: ink,
      onAccent: bg,
      flame: ink,
    };
  };
  return { light: make(c.day.accent), dark: make(c.glow[1]) };
}

export function widgetTheme(settings: Settings): WidgetTheme {
  // Full colour unless the person picked the theme style in Settings.
  const isFilled = settings.widgetStyle !== 'theme';
  const p = isFilled ? filled(settings) : plain(settings);
  // Full-colour widgets are shaded unless the person chose a flat finish.
  if (isFilled && settings.widgetFinish !== 'flat') {
    p.light.shade = shadeOf(p.light.bg);
    p.dark.shade = shadeOf(p.dark.bg);
  }
  const theme: WidgetTheme = { mode: settings.theme, light: p.light, dark: p.dark, filled: isFilled, font: 'Inter' };
  if (settings.streakColor !== 'app') theme.streak = settings.widgetFinish === 'flat' ? { ...STREAK_NAVY, shade: undefined } : STREAK_NAVY;
  return theme;
}
