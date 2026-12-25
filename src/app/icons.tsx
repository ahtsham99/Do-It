import { Redirect, router } from 'expo-router';
import { memo, useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { FlatList, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Glyph, Icon, IconButton, Press, Text, TextInput, showDialog } from '@/components/ui';
import { FAVOURITES } from '@/features/icons/favourites';
import { groupsFor, inTurns, nicest, searchIcons, type IconItem } from '@/features/icons/iconCatalog';
import { iconRequest, type IconRequest } from '@/features/icons/iconPick';
import { recentIcons } from '@/features/icons/recent';
import { useSheetTopInset } from '@/hooks/useTopInset';
import { isGlossy, plainIcon } from '@/lib/glossyIcons';
import { useCountdowns, useGoals, useHabits, useLists, useTasks } from '@/store/hooks';
import { showLockedPremium, useEntitlements } from '@/lib/premium';
import { radius, space, useTheme } from '@/theme';
import { layoutRTL, scrollX, t } from '@/lib/i18n';

const COLS = 5;
const RECENT = 10;
const SUGGESTED = 10;
const GAP = 10;
const MAX_WIDTH = 640;
const TITLE_LINE = 28;
const GOLD = '#E8B53A';

/** The page is one long list of rows, so only the ones near the screen are drawn. */
type Row = { key: string; title: string; first: boolean } | { key: string; icons: IconItem[] };

/** Choose an icon for a plan, habit, goal, countdown or list, grouped by theme. */
export default function IconsScreen() {
  const req = iconRequest();
  // Opened without anything to pick for (a reload on the web).
  if (!req) return <Redirect href="/" />;
  return (
    // Opened over a plan, habit, goal or countdown, iPhone shows this page as a sheet, which already starts below
    // the clock. Measured again from where the page really is, the room for the clock isn't left twice.
    <SafeAreaProvider>
      <Icons req={req} />
    </SafeAreaProvider>
  );
}

/** An icon outside the groups' lists (recent, suggested): never locked. */
const plain = (value: string): IconItem => ({ value, words: '', premium: false });

function Icons({ req }: { req: IconRequest }) {
  const { c } = useTheme();
  const top = useSheetTopInset();
  const { has } = useEntitlements();
  const unlocked = has('premiumIcons');
  const showPremium = showLockedPremium(unlocked);
  const { kind, color: accent } = req;
  const [value, setValue] = useState(req.value);
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width);
  const groups = useMemo(() => groupsFor(kind), [kind]);
  const [active, setActive] = useState(groups[0].id);
  const [query, setQuery] = useState('');
  const plans = useTasks();
  const habits = useHabits();
  const goals = useGoals();
  const countdowns = useCountdowns();
  const lists = useLists();
  // Recently used: icons on your own things, the same kind first.
  const recent = useMemo(
    () => recentIcons({ plan: plans, habit: habits, goal: goals, countdown: countdowns, list: lists }, kind, RECENT),
    [kind, plans, habits, goals, countdowns, lists],
  );
  const suggested = useMemo(
    () =>
      FAVOURITES[kind]
        .map((i) => nicest(i, unlocked))
        .filter((i) => !recent.includes(i))
        .slice(0, SUGGESTED),
    [kind, unlocked, recent],
  );
  const searching = query.trim().length > 0;
  const list = useRef<ComponentRef<typeof FlatList<Row>>>(null);
  const chips = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipAt = useRef<Record<string, { x: number; width: number }>>({});
  const chipsW = useRef({ all: 0, seen: 0 });
  const jumping = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cell = Math.floor((Math.min(width, MAX_WIDTH) - space.lg * 2 - GAP * (COLS - 1)) / COLS);

  const rows = useMemo(() => {
    // The icon it already has is never hidden, so a Premium icon you have stays yours.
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
      add('recent', recent.map(plain));
    }
    if (suggested.length) {
      title('suggested', t('Suggested'));
      add('suggested', suggested.map(plain));
    }
    for (const g of groups) {
      title(g.id, t(g.label));
      add(g.id, inTurns(visible(g.items), COLS));
    }
    return out;
  }, [searching, query, recent, suggested, groups, showPremium, value]);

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

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // Only plans can go without an icon.
  const remove = kind === 'plan' && value ? () => (req.onPick(''), close()) : null;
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
      req.onPick(icon);
      close();
    },
    [req],
  );
  const search = (text: string) => {
    setQuery(text);
    // New results start at the top.
    list.current?.scrollToOffset({ offset: 0, animated: false });
  };
  const showChip = (id: string) => {
    const at = chipAt.current[id];
    if (!at) return;
    // A layout counts from the left; scrolling goes by how far the chip is from where the row starts.
    const { all, seen } = chipsW.current;
    const from = layoutRTL() ? all - at.x - at.width : at.x;
    chips.current?.scrollTo({ x: scrollX(Math.max(0, from - 16), all - seen), animated: true });
  };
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
    let now = groups[0].id;
    rows.forEach((r, i) => {
      if ('title' in r && groups.some((g) => g.id === r.key) && places[i].y <= y) now = r.key;
    });
    if (now !== active) {
      setActive(now);
      showChip(now);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: Math.max(top, space.sm) }}>
      <View style={styles.header}>
        <View style={[styles.side, { alignItems: 'flex-start' }]}>
          <IconButton icon="chevron-back" label={t('Back')} onPress={close} />
        </View>
        <Text style={styles.title}>{t('Icon')}</Text>
        <View style={styles.side}>
          {remove && (
            <Press onPress={remove} hitSlop={12} accessibilityRole="button">
              <Text color={c.accentInk} style={{ fontWeight: '600' }} numberOfLines={1}>
                {t('Remove')}
              </Text>
            </Press>
          )}
        </View>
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
          style={[styles.searchInput, { color: c.text, outlineStyle: 'none' } as object]}
        />
      </View>

      {!searching && (
        <ScrollView
          ref={chips}
          horizontal
          onContentSizeChange={(w) => (chipsW.current.all = w)}
          onLayout={(e) => (chipsW.current.seen = e.nativeEvent.layout.width)}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
          style={{ flexGrow: 0, flexShrink: 0, height: 58 }}>
          {groups.map((g) => {
            const on = g.id === active;
            return (
              <Press
                key={g.id}
                onLayout={(e) => (chipAt.current[g.id] = e.nativeEvent.layout)}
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
                <IconCell key={i.value} item={i} size={cell} selected={i.value === value} locked={i.premium && !unlocked && i.value !== req.value} accent={accent} onPick={pick} />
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
  // As wide on both sides, so the title stays in the middle.
  side: { flex: 1, alignItems: 'flex-end' },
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
  badge: { position: 'absolute', top: -8, end: -8, width: 20, height: 20, borderRadius: 10, borderWidth: 2, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
});
