import { describe, expect, it } from '@jest/globals';
import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

import { glossy, glossyArt, isGlossy, plainIcon } from '@/lib/glossyIcons';

import { ICON_GROUPS, inTurns, searchIcons, type IconItem } from '../iconCatalog';

/** The free icons from before this catalog grew: they must stay free. */
const OLD_FREE = '🎉 🎂 🎁 🎈 🥳 ✨ ✈️ 🚗 🏖️ 🏔️ 🗺️ 🍽️ ☕ 🍕 🍰 ❤️ 💍 💐 🎓 📚 🧪 📝 💼 🚩 🩺 🦷 💊 🏥 🏆 ⚽ 🏀 🚴 🏃 ☀️ ❄️ 🏠 🐾 🚀 ⭐ 🎵 🎟️ 🎬'.split(' ');
const all = ICON_GROUPS.flatMap((g) => g.items);

describe('countdown icon catalog', () => {
  it('keeps every icon that was free before free', () => {
    for (const v of OLD_FREE) expect(all.filter((i) => i.value === v).map((i) => i.premium)).toContain(false);
  });

  it('charges only for the glossy pictures, never for an emoji or a line icon', () => {
    for (const i of all) expect([i.value, i.premium]).toEqual([i.value, isGlossy(i.value)]);
  });

  it('has a picture for every glossy icon', () => {
    for (const i of all) if (i.premium) expect([i.value, !!glossyArt(i.value)]).toEqual([i.value, true]);
  });

  it('only uses line icons that exist in Ionicons', () => {
    for (const i of all) if (/^[a-z0-9-]+$/.test(i.value)) expect(glyphs).toHaveProperty([i.value]);
  });

  it('has no repeats inside a group', () => {
    for (const g of ICON_GROUPS) expect(new Set(g.items.map((i) => i.value)).size).toBe(g.items.length);
  });

  it('finds icons by word, without repeats', () => {
    const eid = searchIcons('eid').map((i) => i.value);
    expect(eid).toContain(glossy('🌙'));
    expect(new Set(eid).size).toBe(eid.length);
    expect(searchIcons('  ')).toEqual([]);
  });

  it('finds the glossy version of an emoji typed into the search box', () => {
    expect(searchIcons('🎂').map((i) => i.value)).toEqual(['🎂', glossy('🎂')]);
  });
});

describe('a group in rows', () => {
  const make = (n: number, premium: boolean) => Array.from({ length: n }, (_, i): IconItem => ({ value: `${premium ? 'p' : 'f'}${i}`, words: '', premium }));
  const rows = (items: IconItem[]) => {
    const flat = inTurns(items, 5).map((i) => (i.premium ? 'P' : 'f'));
    return Array.from({ length: Math.ceil(flat.length / 5) }, (_, i) => flat.slice(i * 5, i * 5 + 5).join(''));
  };

  it('goes free row, Premium row, and fills the gap when the free ones run out', () => {
    expect(rows([...make(7, false), ...make(16, true)])).toEqual(['fffff', 'PPPPP', 'ffPPP', 'PPPPP', 'PPP']);
  });

  it('carries on with free icons when the Premium ones run out', () => {
    expect(rows([...make(12, false), ...make(2, true)])).toEqual(['fffff', 'PPfff', 'ffff']);
  });

  it('leaves free icons in their order when there are no Premium ones to show', () => {
    const free = make(12, false);
    expect(inTurns(free, 5)).toEqual(free);
  });
});

describe('a saved glossy icon', () => {
  it('falls back to the emoji of the same thing', () => {
    expect(plainIcon(glossy('🎂'))).toBe('🎂');
    expect(plainIcon('🎂')).toBe('🎂');
    expect(plainIcon('airplane-outline')).toBe('airplane-outline');
  });

  it('has no picture when it is unknown or not glossy', () => {
    expect(glossyArt('🎂')).toBeNull();
    expect(glossyArt(glossy('🫥'))).toBeNull();
  });
});
