import { beforeAll, describe, expect, it, jest } from '@jest/globals';

import { ICON_GROUPS } from '@/features/icons/iconCatalog';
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
/** Each widget's code, by name: iOS gets it as text and runs it without the app. */
const layouts: Record<string, string> = {};

jest.mock('expo-widgets', () => ({
  createWidget: (name: string, code: string) => {
    layouts[name] = code;
    return {};
  },
}));

const NAMES = ['CountdownWidget', 'TodayWidget', 'HabitsWidget'];
const SIZES = ['systemSmall', 'systemMedium', 'systemLarge'];
const everywhere = NAMES.flatMap((name) => SIZES.map((size) => [name, size] as const));

/** Draws a widget the way iOS does, with stand-ins for Apple's views, for one thing called Rome with this icon. */
function draw(name: string, size: string, icon: string, art = {}): Node[] {
  const views = Object.fromEntries(['Button', 'Capsule', 'Gauge', 'HStack', 'Image', 'Spacer', 'Text', 'VStack'].map((n) => [n, n]));
  const mods = [
    'background', 'buttonStyle', 'containerBackground', 'font', 'foregroundStyle', 'frame', 'gaugeStyle', 'lineLimit', 'minimumScaleFactor', 'monospacedDigit',
    'opacity', 'padding', 'resizable', 'strikethrough', 'widgetAccentedRenderingMode', 'widgetURL',
  ];
  const jsx = (type: string, props: Record<string, unknown>) => ({ type, props });
  const scope = { ...views, ...Object.fromEntries(mods.map((m) => [m, () => ({})])), shapes: { capsule: () => ({}) }, _jsx: jsx, _jsxs: jsx };
  const render = new Function(...Object.keys(scope), `return (${layouts[name]});`)(...Object.values(scope)) as (p: object, e: object) => unknown;
  const drawn = { title: 'Rome', ...widgetIcon(icon, art) };
  const item =
    name === 'CountdownWidget'
      ? { ...drawn, big: '12', small: 'days left', color: '#2F4F40', ink: '#FFFFFF', colorDark: '#2F4F40', inkDark: '#FFFFFF' }
      : { ...drawn, id: 'a', k: 'task', day: '2026-12-25', sub: '', done: false, count: 0, target: 1 };
  const out: Node[] = [];
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk);
    if (!n || typeof n !== 'object') return;
    out.push(n as Node);
    walk((n as Node).props.children);
  };
  walk(render({ items: [item], empty: '', left: 1, total: 1 }, { widgetFamily: size, colorScheme: 'dark' }));
  return out;
}

const words = (nodes: Node[]) => nodes.filter((n) => n.type === 'Text').map((n) => String(n.props.children));
/** Pictures and symbols, without the circle that ticks a row off. */
const pictures = (nodes: Node[]) => nodes.filter((n) => n.type === 'Image').map((n) => n.props.uiImage ?? n.props.systemName).filter((v) => v !== 'circle');

describe('icons on widgets', () => {
  beforeAll(() => {
    for (const name of NAMES) jest.isolateModules(() => require(`../${name}`));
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

  it.each(everywhere)('%s draws a line icon as a picture on %s', (name, size) => {
    const nodes = draw(name, size, 'airplane-outline');
    expect(pictures(nodes)).toEqual(['airplane']);
    expect(words(nodes)).toContain('Rome');
    expect(words(nodes).join(' ')).not.toMatch(/airplane/);
  });

  it.each(everywhere)('%s draws an emoji as it is on %s', (name, size) => {
    const nodes = draw(name, size, '🎂');
    expect(words(nodes)).toEqual(expect.arrayContaining(['🎂', 'Rome']));
    expect(pictures(nodes)).toEqual([]);
  });

  it.each(everywhere)('%s draws a glossy icon from its picture on %s, or as its emoji without one', (name, size) => {
    const file = 'file:///shared/1f382.webp';
    const withArt = draw(name, size, glossy('🎂'), { [glossy('🎂')]: file });
    expect(pictures(withArt)).toEqual([file]);
    expect(words(withArt)).not.toContain('🎂');

    const without = draw(name, size, glossy('🎂'));
    expect(pictures(without)).toEqual([]);
    expect(words(without)).toContain('🎂');
  });

  it.each(SIZES)('a plan without an icon is only its title on %s', (size) => {
    const nodes = draw('TodayWidget', size, '');
    expect(pictures(nodes)).toEqual([]);
    // The circle and the title, with nothing in between.
    const row = nodes.find((n) => n.type === 'Button')!.props.children as Node;
    expect((row.props.children as unknown[]).filter(Boolean).map((n) => (n as Node).type)).toEqual(['Image', 'Text', 'Spacer']);
  });

  it('shows an hourglass, not words, for a name it does not know', () => {
    expect(widgetIcon('some-old-icon')).toEqual({ icon: '', symbol: 'hourglass', art: '' });
    expect(widgetIcon(undefined)).toEqual({ icon: '', symbol: '', art: '' });
    expect(widgetIcon(null)).toEqual({ icon: '', symbol: '', art: '' });
  });
});
