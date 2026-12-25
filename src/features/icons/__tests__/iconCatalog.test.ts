import { describe, expect, it } from '@jest/globals';
import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

import { CATEGORY_DEFAULTS, COUNTDOWN_ICONS } from '@/features/countdowns/logic';
import { GOAL_TEMPLATES } from '@/features/goals/logic';
import { INTENT_ICONS } from '@/features/onboarding/intents';
import { SUGGESTIONS } from '@/features/onboarding/suggestions';
import { glossy, glossyArt, isGlossy, plainIcon } from '@/lib/glossyIcons';
import { DEFAULT_LISTS } from '@/store/types';

import { FAVOURITES } from '../favourites';
import { groupsFor, ICON_GROUPS, inTurns, nicest, searchIcons, type IconItem, type IconKind } from '../iconCatalog';

/** Every icon someone could pick before this catalog was shared: countdowns, then habits, then goals. They must stay free. */
const OLD_FREE = '🎉 🎂 🎁 🎈 🥳 ✨ ✈️ 🚗 🏖️ 🏔️ 🗺️ 🍽️ ☕ 🍕 🍰 ❤️ 💍 💐 🎓 📚 🧪 📝 💼 🚩 🩺 🦷 💊 🏥 🏆 ⚽ 🏀 🚴 🏃 ☀️ ❄️ 🏠 🐾 🚀 ⭐ 🎵 🎟️ 🎬 💧 📖 📚 🏃 🏋️ 🚴 🧘 😴 🥗 🍎 ☕ 💊 ❤️ 🙂 🎵 ✍️ 💻 🗣️ 🌅 🌙 📵 💰 🎨 ✅ 🎯 🧠 💪 🎸 🌱 🚭 🧹 📸'.split(' ');
const all = ICON_GROUPS.flatMap((g) => g.items);

const KINDS: IconKind[] = ['plan', 'habit', 'goal', 'countdown', 'list'];

describe('icon catalog', () => {
  it('keeps every icon that was free before free', () => {
    for (const v of OLD_FREE) expect(all.filter((i) => i.value === v).map((i) => i.premium)).toContain(false);
  });

  it('charges only for the glossy pictures, never for an emoji or a line icon', () => {
    for (const i of all) expect([i.value, i.premium]).toEqual([i.value, isGlossy(i.value)]);
  });

  it('has every icon the app gives out by itself, for free', () => {
    const given = [
      ...Object.values(SUGGESTIONS).flatMap((list) => list.map((x) => ('icon' in x ? x.icon : ''))),
      ...INTENT_ICONS,
      ...GOAL_TEMPLATES.map((x) => x.icon),
      ...DEFAULT_LISTS.map((x) => x.icon),
      ...Object.values(CATEGORY_DEFAULTS).map((x) => x.icon),
      ...COUNTDOWN_ICONS,
    ].filter(Boolean);
    expect(given.length).toBeGreaterThan(60);
    const free = new Set(all.filter((i) => !i.premium).map((i) => i.value));
    expect([...new Set(given)].filter((v) => !free.has(v))).toEqual([]);
  });

  it('only suggests icons that are in it and free, without repeats', () => {
    const free = new Set(all.filter((i) => !i.premium).map((i) => i.value));
    for (const kind of KINDS) {
      expect({ kind, missing: FAVOURITES[kind].filter((v) => !free.has(v)) }).toEqual({ kind, missing: [] });
      expect(new Set(FAVOURITES[kind]).size).toBe(FAVOURITES[kind].length);
    }
  });

  it('starts with everyday things, except for a countdown, and always has every group', () => {
    for (const kind of KINDS) {
      const ids = groupsFor(kind).map((g) => g.id);
      expect([kind, ids[0]]).toEqual([kind, kind === 'countdown' ? 'celebration' : 'everyday']);
      expect([...ids].sort()).toEqual(ICON_GROUPS.map((g) => g.id).sort());
    }
  });

  it('suggests the glossy version with Premium, and the emoji without it or when there is no picture', () => {
    expect(nicest('🏋️', true)).toBe(glossy('🏋️'));
    expect(nicest('🏋️', false)).toBe('🏋️');
    expect(nicest('🗣️', true)).toBe('🗣️');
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
