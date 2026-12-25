import { beforeAll, describe, expect, it, jest } from '@jest/globals';

import { ICON_GROUPS } from '@/features/countdowns/iconCatalog';
import { glossy } from '@/lib/glossyIcons';

import { widgetIcon } from '../widgetIcon';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: { (id: string): any; resolve: (id: string) => string };
const { readFileSync } = require('fs') as { readFileSync: (file: string, enc: 'utf8') => string };

/**
 * Widgets can't draw the app's icon font: a line icon saved as
 * "airplane-outline" was written out as those words on the Home Screen.
 */
const LINE = /^[a-z0-9-]+$/;
const icons = [...new Set(ICON_GROUPS.flatMap((g) => g.items.map((i) => i.value)))];
const lineIcons = icons.filter((v) => LINE.test(v));

type Node = { type: string; props: Record<string, unknown> };
let layout = '';

jest.mock('expo-widgets', () => ({
  createWidget: (_name: string, code: string) => {
    layout = code;
    return {};
  },
}));

/** Draws the Countdown widget the way iOS does (its code runs as text), with stand-ins for Apple's views. */
function draw(family: string, icon: string, art = {}): Node[] {
  const views = Object.fromEntries(['HStack', 'Image', 'Spacer', 'Text', 'VStack'].map((n) => [n, n]));
  const mods = ['background', 'containerBackground', 'font', 'foregroundStyle', 'frame', 'lineLimit', 'minimumScaleFactor', 'monospacedDigit', 'opacity', 'padding', 'resizable', 'widgetAccentedRenderingMode', 'widgetURL'];
  const jsx = (type: string, props: Record<string, unknown>) => ({ type, props });
  const scope = { ...views, ...Object.fromEntries(mods.map((m) => [m, () => ({})])), shapes: { capsule: () => ({}) }, _jsx: jsx, _jsxs: jsx };
  const render = new Function(...Object.keys(scope), `return (${layout});`)(...Object.values(scope)) as (p: object, e: object) => unknown;
  const item = { title: 'Rome', ...widgetIcon(icon, art), big: '12', small: 'days left', color: '#2F4F40', ink: '#FFFFFF', colorDark: '#2F4F40', inkDark: '#FFFFFF' };
  const out: Node[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    out.push(n as Node);
    walk((n as Node).props.children);
  };
  walk(render({ items: [item], empty: '' }, { widgetFamily: family, colorScheme: 'dark' }));
  return out;
}

const words = (nodes: Node[]) => nodes.filter((n) => n.type === 'Text').map((n) => String(n.props.children));

describe('countdown icons on widgets', () => {
  beforeAll(() => {
    jest.isolateModules(() => require('../CountdownWidget'));
  });

  it('gives every line icon a symbol or an emoji, never the fallback', () => {
    expect(lineIcons.length).toBeGreaterThan(100);
    for (const v of lineIcons) {
      const { icon, symbol, art } = widgetIcon(v);
      expect({ v, drawn: !!icon !== !!symbol, art }).toEqual({ v, drawn: true, art: '' });
      expect(icon).not.toMatch(LINE);
      if (v !== 'hourglass-outline') expect({ v, symbol }).not.toEqual({ v, symbol: 'hourglass' });
    }
  });

  it('only uses symbols that exist on iOS 16.4', () => {
    // The package lists symbols by the version that added them; 4.2 came with iOS 16.4.
    const src = readFileSync(require.resolve('sf-symbols-typescript/package.json').replace('package.json', 'dist/index.d.ts'), 'utf8');
    const upTo16 = src.slice(0, src.indexOf('export type SFSymbols5_0'));
    for (const v of lineIcons) {
      const { symbol } = widgetIcon(v);
      if (symbol) expect({ v, symbol, known: upTo16.includes(`| '${symbol}'\n`) }).toEqual({ v, symbol, known: true });
    }
  });

  it.each(['systemSmall', 'systemMedium', 'systemLarge'])('draws a line icon as a picture on %s', (family) => {
    const nodes = draw(family, 'airplane-outline');
    expect(nodes.filter((n) => n.type === 'Image').map((n) => n.props.systemName)).toEqual(['airplane']);
    expect(words(nodes)).toContain('Rome');
    expect(words(nodes).join(' ')).not.toMatch(/airplane/);
  });

  it.each(['systemSmall', 'systemMedium', 'systemLarge'])('still draws an emoji as it is on %s', (family) => {
    const nodes = draw(family, '🎂');
    expect(words(nodes)).toContain('🎂');
    expect(nodes.some((n) => n.type === 'Image')).toBe(false);
  });

  it('shows an hourglass, not words, for a name it does not know', () => {
    expect(widgetIcon('some-old-icon')).toEqual({ icon: '', symbol: 'hourglass', art: '' });
    expect(widgetIcon(undefined)).toEqual({ icon: '', symbol: '', art: '' });
  });

  it.each(['systemSmall', 'systemMedium', 'systemLarge'])('draws a glossy icon from its picture on %s, or as its emoji without one', (family) => {
    const file = 'file:///shared/1f382.webp';
    const withArt = draw(family, glossy('🎂'), { [glossy('🎂')]: file });
    expect(withArt.filter((n) => n.type === 'Image').map((n) => n.props.uiImage)).toEqual([file]);
    expect(words(withArt)).not.toContain('🎂');

    const without = draw(family, glossy('🎂'));
    expect(without.some((n) => n.type === 'Image')).toBe(false);
    expect(words(without)).toContain('🎂');
  });
});
