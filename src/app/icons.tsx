import { router } from 'expo-router';
import { memo, useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, ScrollView, StyleSheet, TextInput, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { Glyph, Icon, IconButton, Press, Text, showDialog } from '@/components/ui';
import { ICON_GROUPS, inTurns, searchIcons, type IconItem } from '@/features/countdowns/iconCatalog';
import { iconRequest } from '@/features/countdowns/iconPick';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { isGlossy, plainIcon } from '@/lib/glossyIcons';
import { useCountdowns } from '@/store/hooks';
import { showLockedPremium, useEntitlements } from '@/lib/premium';
import { radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

const COLS = 5;
const RECENT = 10;
const GAP = 10;
const MAX_WIDTH = 640;
const TITLE_LINE = 28;
const GOLD = '#E8B53A';

/** The page is one long list of rows, so only the ones near the screen are drawn. */
type Row = { key: string; title: string; first: boolean } | { key: string; icons: IconItem[] };

/** Choose a countdown icon, grouped by theme. */
export default function IconsScreen() {
  const { c } = useTheme();
  const top = useSheetTopInset();
  const { has } = useEntitlements();
  const unlocked = has('premiumIcons');
  const showPremium = showLockedPremium(unlocked);
  const req = iconRequest();
  const [value, setValue] = useState(req?.value ?? '');
  const accent = req?.color ?? c.accent;
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const [active, setActive] = useState(ICON_GROUPS[0].id);
  const [query, setQuery] = useState('');
  const countdowns = useCountdowns();
  // Recently used: icons on your countdowns, last edited first.
  const recent = useMemo(() => {
    const out: IconItem[] = [];
    for (const cd of [...countdowns].sort((a, b) => b.updatedAt - a.updatedAt)) {
      if (!cd.icon || out.some((i) => i.value === cd.icon)) continue;
      out.push({ value: cd.icon, words: '', premium: false });
      if (out.length === RECENT) break;
    }
    return out;
  }, [countdowns]);
  const searching = query.trim().length > 0;
  const list = useRef<ComponentRef<typeof FlatList<Row>>>(null);
  const chips = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipX = useRef<Record<string, number>>({});
  const jumping = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cell = Math.floor((Math.min(width, MAX_WIDTH) - space.lg * 2 - GAP * (COLS - 1)) / COLS);

  const rows = useMemo(() => {
    // The icon a countdown already has is never hidden, so a Premium icon you have stays yours.
    const visible = (items: IconItem[]) => items.filter((i) => !i.premium || showPremium || i.value === value);
    const out: Row[] = [];
    const add = (id: string, items: IconItem[]) => {
      for (let i = 0; i < items.length; i += COLS) out.push({ key: `${id}-${i}`, icons: items.slice(i, i + COLS) });
    };
    const title = (id: string, text: string) => out.push({ key: id, title: text, first: !out.length });
    if (searching) {
      add('found', visible(searchIcons(query)));
      return out;
    }
    if (recent.length) {
      title('recent', t('Recently used'));
      add('recent', recent);
    }
    for (const g of ICON_GROUPS) {
      title(g.id, t(g.label));
      add(g.id, inTurns(visible(g.items), COLS));
    }
    return out;
  }, [searching, query, recent, showPremium, value]);

  // Where each row sits, so the chips can jump to rows that aren't drawn yet.
  const places = useMemo(() => {
    let y = space.lg;
    return rows.map((r) => {
      const height = 'title' in r ? titleHeight(r.first, window.fontScale) : cell + GAP;
      const at = { y, height };
      y += height;
      return at;
    });
  }, [rows, cell, window.fontScale]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/countdowns'));
  const pick = useCallback(
    (icon: string, locked: boolean) => {
      if (locked) {
        showDialog({
          title: t('Premium icons'),
          message: t('Icons with a ✦ come with Do It Premium. Everything you use today stays free.'),
          actions: [{ label: t('Sounds good'), onPress: () => {} }],
        });
        return;
      }
      setValue(icon);
      req?.onPick(icon);
      close();
    },
    [req],
  );
  const search = (text: string) => {
    setQuery(text);
    // New results start at the top.
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const showChip = (id: string) =>
    chips.current?.scrollTo({
      x: Math.max(0, (chipX.current[id] ?? 0) - 16),
      animated: true,
    });
  // While a jump is on its way, the chips don't light up for the groups it passes.
  const hold = (ms: number) => {
    clearTimeout(jumping.current);
    jumping.current = setTimeout(() => (jumping.current = undefined), ms);
  };
  const jump = (id: string) => {
    const at = places[rows.findIndex((r) => r.key === id)];
    if (!at) return;
    setActive(id);
    showChip(id);
    hold(500);
    // The name lands just under the chips, without the space above it.
    list.current?.scrollToOffset({ offset: at.y + at.height - titleHeight(true, window.fontScale) - space.sm, animated: true });
  };
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    // A long way takes the web a couple of seconds, so wait until it stops moving.
    if (jumping.current) return hold(150);
    if (searching) return;
    const y = e.nativeEvent.contentOffset.y + 40;
    let now = ICON_GROUPS[0].id;
    rows.forEach((r, i) => {
      if ('title' in r && r.key !== 'recent' && places[i].y <= y) now = r.key;
    });
    if (now !== active) {
      setActive(now);
      showChip(now);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: top }}>
      <View style={styles.header}>
        <IconButton icon="chevron-back" label={t('Back')} onPress={close} />
        <Text style={styles.title}>{t('Icon')}</Text>
        <View style={{ width: 44 }} />
      </View>

      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Icon name="search" size={18} color={c.textMuted} />
        <TextInput
          value={query}
          onChangeText={search}
          placeholder={t('Search icons')}
          placeholderTextColor={c.textMuted}
          autoCorrect={false}
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel={t('Search icons')}
          style={[styles.searchInput, { color: c.text }]}
        />
      </View>

      {!searching && (
        <ScrollView ref={chips} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={{ flexGrow: 0, flexShrink: 0, height: 58 }}>
          {ICON_GROUPS.map((g) => {
            const on = g.id === active;
            return (
              <Press
                key={g.id}
                onLayout={(e) => (chipX.current[g.id] = e.nativeEvent.layout.x)}
                onPress={() => jump(g.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: on ? c.accent : c.surface,
                    borderColor: on ? c.accent : c.border,
                  },
                ]}>
                <Icon name={g.icon} size={16} color={on ? c.accentText : c.text} />
                <Text variant="small" color={on ? c.accentText : c.text} style={{ fontWeight: '600' }}>
                  {t(g.label)}
                </Text>
              </Press>
            );
          })}
        </ScrollView>
      )}

      <FlatList
        key={searching ? 'found' : 'all'}
        ref={list}
        style={{ flex: 1 }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        data={rows}
        keyExtractor={(r) => r.key}
        getItemLayout={(_, i) => ({ length: places[i].height, offset: places[i].y, index: i })}
        // Opens with one screen of icons; the rest are filled in while you look, ready for a jump.
        initialNumToRender={12}
        maxToRenderPerBatch={8}
        windowSize={21}
        renderItem={({ item: r }) =>
          'title' in r ? (
            <View style={{ height: titleHeight(r.first, window.fontScale), justifyContent: 'flex-end', paddingBottom: space.md }}>
              <Text style={styles.section} numberOfLines={1}>
                {r.title}
              </Text>
            </View>
          ) : (
            <View style={styles.row}>
              {r.icons.map((i) => (
                <IconCell key={i.value} item={i} size={cell} selected={i.value === value} locked={i.premium && !unlocked && i.value !== req?.value} accent={accent} onPick={pick} />
              ))}
            </View>
          )
        }
        ListEmptyComponent={
          <Text tone="muted" style={{ textAlign: 'center', marginTop: space.xl }}>
            {t('No icons match "{q}"', { q: query.trim() })}
          </Text>
        }
        ListFooterComponent={
          !unlocked && showPremium && rows.length ? (
            <Text variant="small" tone="muted" style={{ textAlign: 'center', marginTop: space.lg }}>
              {t('Icons with a ✦ come with Premium.')}
            </Text>
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={onScroll}
        onScrollBeginDrag={() => hold(0)}
        scrollEventThrottle={32}
        contentContainerStyle={styles.body}
      />
    </View>
  );
}

/** A group's name, and the space above it and below it. */
const titleHeight = (first: boolean, fontScale: number) => Math.ceil(TITLE_LINE * fontScale) + space.md + (first ? 0 : space.xl - GAP);

const IconCell = memo(function IconCell({
  item,
  size,
  selected,
  locked,
  accent,
  onPick,
}: {
  item: IconItem;
  size: number;
  selected: boolean;
  locked: boolean;
  accent: string;
  onPick: (icon: string, locked: boolean) => void;
}) {
  const { c, dark } = useTheme();
  // Read out as the emoji of the same thing, or the line icon's name.
  const name = plainIcon(item.value).replace(/-outline$/, '');
  return (
    <Press
      onPress={() => onPick(item.value, locked)}
      accessibilityRole="button"
      accessibilityLabel={locked ? t('{i}, premium', { i: name }) : name}
      accessibilityState={{ selected }}
      style={[
        styles.cell,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.3),
          // At night the glossy ones sit on a lighter tile, so the dark ones still show.
          backgroundColor: dark && isGlossy(item.value) ? c.surfaceAlt : c.surface,
          borderColor: selected ? accent : c.border,
        },
      ]}>
      <Glyph value={item.value} size={Math.round(size * 0.46)} color={c.text} />
      {locked && (
        <View style={[styles.badge, { borderColor: c.bg }]}>
          <Icon name="sparkles" size={10} color="#2B2112" />
        </View>
      )}
    </Press>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  title: { fontSize: 20, fontWeight: '700' },
  chips: {
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 40,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  body: {
    padding: space.lg,
    paddingBottom: space.xxl * 2,
    maxWidth: MAX_WIDTH,
    width: '100%',
    alignSelf: 'center',
  },
  section: { fontSize: 20, lineHeight: TITLE_LINE, fontWeight: '600', opacity: 0.6 },
  row: { flexDirection: 'row', gap: GAP, marginBottom: GAP },
  cell: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    height: 44,
    marginHorizontal: space.lg,
    marginTop: space.xs,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: 0 },
  // Sits on the tile's corner, clear of the picture.
  badge: { position: 'absolute', top: -8, right: -8, width: 20, height: 20, borderRadius: 10, borderWidth: 2, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
});
