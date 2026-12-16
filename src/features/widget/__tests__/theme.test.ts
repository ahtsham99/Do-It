import { describe, expect, it } from '@jest/globals';

import { DEFAULT_SETTINGS, type Settings } from '@/store/types';
import { NIGHT_COLORS } from '@/theme/colors';

import { widgetTheme } from '../theme';

const settings = (over: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...over });
const HEX = /^#[0-9A-F]{6}([0-9A-F]{2})?$/i;

describe('widgetTheme', () => {
  it('fills widgets with the app colour by default', () => {
    const th = widgetTheme(settings({ nightColor: 'ember', plan: 'free' }));
    expect(th.filled).toBe(true);
    expect(th.light.bg).toBe(NIGHT_COLORS.ember.day.accent);
    expect(th.dark.bg).toBe(NIGHT_COLORS.ember.glow[1]);
    expect(th.font).toBe('Inter');
  });

  it('uses the app background and the app colour as accent in the theme style', () => {
    const th = widgetTheme(settings({ widgetStyle: 'theme', nightColor: 'violet', dayBackground: 'sand', nightBackground: 'jet' }));
    expect(th.filled).toBe(false);
    expect(th.light.bg).toBe('#EFE3CE');
    expect(th.light.accent).toBe(NIGHT_COLORS.violet.day.accent);
    expect(th.dark.accent).toBe(NIGHT_COLORS.violet.accent);
  });

  it('follows the app light/dark choice', () => {
    expect(widgetTheme(settings({ theme: 'dark' })).mode).toBe('dark');
    expect(widgetTheme(settings({ theme: 'system' })).mode).toBe('system');
  });

  it('falls back to Forest for a premium colour without Premium, as the app does', () => {
    const th = widgetTheme(settings({ widgetStyle: 'theme', nightColor: 'ruby', plan: 'free' }));
    expect(th.light.accent).toBe(NIGHT_COLORS.forest.day.accent);
  });

  it('only sends colours SwiftUI can read', () => {
    for (const style of ['theme', 'colour'] as const) {
      for (const nightColor of ['forest', 'mono', 'custom'] as const) {
        const th = widgetTheme(settings({ widgetStyle: style, nightColor, customColor: '#F5B82E', plan: 'premium' }));
        for (const p of [th.light, th.dark, th.streak!]) for (const v of Object.values(p).flat()) expect(v).toMatch(HEX);
      }
    }
  });

  it('shades full-colour widgets unless the finish is flat', () => {
    const th = widgetTheme(settings({ nightColor: 'forest' }));
    expect(th.dark.shade).toHaveLength(3);
    expect(th.dark.shade![1]).toBe(th.dark.bg);
    expect(widgetTheme(settings({ widgetFinish: 'flat' })).dark.shade).toBeUndefined();
    expect(widgetTheme(settings({ widgetStyle: 'theme' })).light.shade).toBeUndefined();
  });

  it('gives the Streak widget shaded navy by default, or the shared look', () => {
    expect(widgetTheme(settings()).streak?.shade).toEqual(['#3A4A5E', '#22304A', '#141C2C']);
    expect(widgetTheme(settings({ widgetFinish: 'flat' })).streak?.shade).toBeUndefined();
    expect(widgetTheme(settings({ streakColor: 'app' })).streak).toBeUndefined();
  });
});
