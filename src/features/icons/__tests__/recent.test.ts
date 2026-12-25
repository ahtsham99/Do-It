import { describe, expect, it } from '@jest/globals';

import type { IconKind } from '../iconCatalog';
import { recentIcons } from '../recent';

const none = { plan: [], habit: [], goal: [], countdown: [], list: [] };
const used = (icon: string | null | undefined, updatedAt: number) => ({ icon, updatedAt });

describe('recently used icons', () => {
  it('starts with the same kind of thing, last changed first, then everything else', () => {
    const things = { ...none, plan: [used('📞', 1), used('🛒', 5)], habit: [used('💧', 9)], goal: [used('🎯', 7)] };
    expect(recentIcons(things, 'plan', 10)).toEqual(['🛒', '📞', '💧', '🎯']);
    expect(recentIcons(things, 'goal', 10)).toEqual(['🎯', '💧', '🛒', '📞']);
  });

  it('shows an icon once, and never more than asked for', () => {
    const things = { ...none, plan: [used('📞', 3), used('📞', 2), used('🛒', 1)], habit: [used('🛒', 9), used('💧', 8)] };
    expect(recentIcons(things, 'plan', 10)).toEqual(['📞', '🛒', '💧']);
    expect(recentIcons(things, 'plan', 2)).toEqual(['📞', '🛒']);
    expect(recentIcons(things, 'plan', 0)).toEqual([]);
  });

  it('leaves out plans without an icon and the lists the app starts with', () => {
    const things = { ...none, plan: [used(null, 5), used(undefined, 4), used('', 3)], list: [used('🔔', 0), used('🧳', 2)] };
    for (const kind of Object.keys(none) as IconKind[]) expect(recentIcons(things, kind, 10)).toEqual(['🧳']);
  });
});
