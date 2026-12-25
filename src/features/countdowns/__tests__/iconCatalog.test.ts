import { describe, expect, it } from '@jest/globals';
import glyphs from '@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json';

import { ICON_GROUPS, PREMIUM_COUNTDOWN_ICONS, searchIcons } from '../iconCatalog';

/** The free icons from before this catalog grew: they must stay free. */
const OLD_FREE = '🎉 🎂 🎁 🎈 🥳 ✨ ✈️ 🚗 🏖️ 🏔️ 🗺️ 🍽️ ☕ 🍕 🍰 ❤️ 💍 💐 🎓 📚 🧪 📝 💼 🚩 🩺 🦷 💊 🏥 🏆 ⚽ 🏀 🚴 🏃 ☀️ ❄️ 🏠 🐾 🚀 ⭐ 🎵 🎟️ 🎬'.split(' ');

describe('countdown icon catalog', () => {
  it('keeps every icon that was free before free', () => {
    for (const i of OLD_FREE) expect(PREMIUM_COUNTDOWN_ICONS.has(i)).toBe(false);
  });

  it('only uses line icons that exist in Ionicons', () => {
    for (const g of ICON_GROUPS)
      for (const i of g.items) if (/^[a-z0-9-]+$/.test(i.value)) expect(glyphs).toHaveProperty([i.value]);
  });

  it('has no repeats inside a group', () => {
    for (const g of ICON_GROUPS) expect(new Set(g.items.map((i) => i.value)).size).toBe(g.items.length);
  });

  it('finds icons by word, without repeats', () => {
    const eid = searchIcons('eid').map((i) => i.value);
    expect(eid).toContain('🌙');
    expect(new Set(eid).size).toBe(eid.length);
    expect(searchIcons('  ')).toEqual([]);
  });
});
