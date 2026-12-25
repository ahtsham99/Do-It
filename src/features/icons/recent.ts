import type { IconKind } from './iconCatalog';

interface Used {
  icon?: string | null;
  updatedAt: number;
}

/**
 * Icons already in use, last changed first: the ones on the same kind of
 * thing, then the ones on everything else.
 */
export function recentIcons(things: Record<IconKind, Used[]>, kind: IconKind, max: number): string[] {
  const others = (Object.keys(things) as IconKind[]).filter((k) => k !== kind).flatMap((k) => things[k]);
  const out = new Set<string>();
  for (const group of [things[kind], others]) {
    // The lists the app starts with were never touched (0), so they don't count as used.
    const used = group.filter((x) => x.icon && x.updatedAt > 0).sort((a, b) => b.updatedAt - a.updatedAt);
    for (const x of used) {
      if (out.size === max) return [...out];
      out.add(x.icon!);
    }
  }
  return [...out];
}
