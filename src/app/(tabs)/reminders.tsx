import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card, Empty, Fab, Glyph, Icon, Press, Screen, Section, Segmented, Text, TextInput, showDialog, showToast } from '@/components/ui';
import { CountdownsBody } from '@/features/countdowns/CountdownsBody';
import { listLabel } from '@/features/reminders/listLabel';
import { isUpcoming } from '@/features/countdowns/logic';
import { openIconPicker } from '@/features/icons/iconPick';
import { AISLES, aisleFor } from '@/features/reminders/aisles';
import { InlineAdd, type InlineAddHandle } from '@/features/reminders/InlineAdd';
import { isShopping as isShoppingListOf } from '@/features/reminders/ReminderForm';
import { ReminderSheet } from '@/features/reminders/ReminderSheet';
import { ReminderRow } from '@/features/reminders/ReminderRow';
import { addList, clearDone, deleteList, restoreReminders, setAisle, setListIcon, setListType } from '@/store/actions/reminders';
import { useCountdowns, useLists, useNotes, useReminders, useSettings } from '@/store/hooks';
import { useLinkParams } from '@/hooks/useLinkParams';
import { useTabBarBottom } from '@/hooks/useTopInset';
import { recall, remember } from '@/lib/uiMemory';
import { INBOX_LIST, type ReminderItem } from '@/store/types';
import { FAB_CLEARANCE, TAB_BAR_SPACE, font, radius, space, useTheme } from '@/theme';
import { combine, todayKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { TourSpot } from '@/features/tour/TourSpot';
import { getSpotlight, subscribeSpotlight } from '@/features/spotlight/spotlight';
import { getState } from '@/store/store';
import { useQuick } from '@/features/tabbar/quick';
import { addItem } from '@/features/tabbar/tabMenus';

type View_ = 'reminders' | 'countdowns';

/**
 * Things to remember — not your schedule. Lists like Reminders and Groceries,
 * and, one tap over, Countdowns. Notes (recipes, ideas, packing lists) open
 * as their own page from the button at the top.
 */
export default function RemindersScreen() {
  const { c, fonts } = useTheme();
  const tabBottom = useTabBarBottom();
  const params = useLinkParams<'view'>();
  const [view, setViewState] = useState<View_>(() => (params.view === 'countdowns' ? 'countdowns' : recall<string>('reminders.view', 'reminders') === 'countdowns' ? 'countdowns' : 'reminders'));
  const [seen, setSeen] = useState(params.view);
  if (params.view !== seen) {
    setSeen(params.view);
    if (params.view === 'countdowns' || params.view === 'reminders') setViewState(params.view);
  }
  // Notes used to be half of the switch: an old link to it opens the Notes page.
  useEffect(() => {
    if (params.view === 'notes') router.push('/notes');
  }, [params.view]);
  const setView = (v: View_) => {
    remember('reminders.view', v);
    setViewState(v);
  };
  const notes = useNotes();
  const countdowns = useCountdowns();
  const upcomingCount = countdowns.filter((x) => isUpcoming(x)).length;
  const addCountdown = () => router.push('/countdown');
  // Hold the Reminders tab → Reminders or Countdowns.
  useQuick('reminders', (v) => (v === 'countdowns' || v === 'reminders') && setView(v));
  const addNote = () => router.push('/note');
  const lists = useLists();
  const items = useReminders();
  const [listId, setListState] = useState(() => recall('reminders.list', INBOX_LIST));
  const [showDone, setShowDone] = useState(false);
  const [newList, setNewList] = useState<string | null>(null);
  const [sheet, setSheet] = useState<{ open: boolean; item?: ReminderItem; draft?: string }>({ open: false });
  const [filter, setFilter] = useState<Filter | null>(null);
  const inline = useRef<InlineAddHandle>(null);
  const { aisleMemory } = useSettings();
  const setList = (id: string) => {
    remember('reminders.list', id);
    setListState(id);
  };

  // A tapped notification points at a reminder: show its list (the row then lights itself up).
  useEffect(() => {
    const go = () => {
      const s = getSpotlight();
      if (s?.kind !== 'reminder') return;
      const item = getState().reminders.find((r) => r.id === s.id);
      if (!item) return;
      setViewState('reminders');
      setListState(item.listId);
      if (item.done) setShowDone(true);
    };
    go();
    return subscribeSpotlight(go);
  }, [items]);

  const current = lists.find((l) => l.id === listId);
  // Reminders is the main list; fall back to it if a list was deleted.
  const activeId = current ? current.id : INBOX_LIST;
  const inList = items.filter((r) => r.listId === activeId);
  // Flagged first, then alerts (soonest first), then the rest in the order added.
  const allOpen = inList
    .filter((r) => !r.done)
    .sort(
      (a, b) =>
        Number(!!b.flagged) - Number(!!a.flagged) ||
        (a.remindAt && b.remindAt ? a.remindAt - b.remindAt : a.remindAt ? -1 : b.remindAt ? 1 : a.createdAt - b.createdAt),
    );
  // The quiet summary: tap a count to show just those.
  const endOfToday = combine(todayKey(), '23:59').getTime();
  const FILTERS: Record<Filter, (r: ReminderItem) => boolean> = {
    today: (r) => !!r.remindAt && r.remindAt <= endOfToday,
    scheduled: (r) => !!r.remindAt,
    flagged: (r) => !!r.flagged,
  };
  const open = filter ? allOpen.filter(FILTERS[filter]) : allOpen;
  const done = inList.filter((r) => r.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const counts = (id: string) => items.filter((r) => !r.done && r.listId === id).length;

  const createList = () => {
    const name = newList?.trim();
    if (!name) return setNewList(null);
    const l = addList(name);
    setNewList(null);
    setList(l.id);
  };

  const listOptions = () => {
    if (!current) return;
    const grocery = isShoppingListOf(current);
    showDialog({
      title: listLabel(current),
      message: grocery ? t('Items are grouped by aisle. Hold an item to move it to another aisle.') : undefined,
      actions: [
        {
          label: t('Change icon'),
          onPress: () => openIconPicker({ kind: 'list', value: current.icon, color: c.accent, onPick: (icon) => setListIcon(current.id, icon, grocery ? 'groceries' : 'standard') }),
        },
        {
          label: grocery ? t('Make it a regular list') : t('Make it a grocery list'),
          onPress: () => setListType(current.id, grocery ? 'standard' : 'groceries'),
        },
        ...(current.id === INBOX_LIST
          ? []
          : [
        {
          label: t('Delete this list'),
          destructive: true,
          onPress: () =>
            showDialog({
              title: t('Delete “{name}”?', { name: current.name }),
              message: t('The list and everything in it will be removed.'),
              actions: [{ label: t('Delete list'), destructive: true, onPress: () => (deleteList(current.id), setList(INBOX_LIST)) }],
            }),
        },
            ]),
      ],
    });
  };

  const clear = () => {
    const ids = clearDone(activeId);
    showToast(t('Cleared {n} done', { n: ids.length }), 'checkmark-done-outline', { label: t('Undo'), onPress: () => restoreReminders(ids) });
  };

  const addTo = activeId;
  const isShopping = isShoppingListOf(current ?? lists.find((l) => l.id === INBOX_LIST));
  // Shopping lists: grouped by aisle, ticked items at the bottom of their aisle.
  const aisles = isShopping
    ? AISLES.map((a) => ({ ...a, items: [...allOpen, ...done].filter((r) => aisleFor(r, aisleMemory) === a.id) })).filter((a) => a.items.length)
    : [];
  const moveAisle = (item: ReminderItem) =>
    showDialog({
      title: t('Move “{title}” to', { title: item.title }),
      actions: AISLES.map((a) => ({ label: `${a.icon}  ${t(a.label)}`, onPress: () => setAisle(item, a.id) })),
    });

  return (
    <>
    <ReminderSheet visible={sheet.open} existing={sheet.item} draft={sheet.draft} defaultListId={addTo} onClose={() => setSheet({ open: false })} />
    <Screen
      title={view === 'countdowns' ? t('Countdowns') : t('Reminders')}
      subtitle={view === 'countdowns' ? t('The days worth watching') : allOpen.length ? t('{n} to remember', { n: allOpen.length }) : t('All clear')}
      contentStyle={{ paddingBottom: TAB_BAR_SPACE + tabBottom + FAB_CLEARANCE }}
      right={
        <Press onPress={() => router.push('/notes')} hitSlop={8} accessibilityLabel={t('Notes')} style={[styles.notesBtn, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Icon name="document-text-outline" size={16} color={c.text} />
          <Text variant="small" style={{ fontWeight: '600' }}>{t('Notes')}</Text>
          {notes.length > 0 && (
            <Text variant="small" tone="muted">{notes.length}</Text>
          )}
        </Press>
      }>
      <TourSpot id="reminders.switch">
      <Segmented<View_>
        tone="accent"
        value={view}
        onChange={setView}
        options={[
          { value: 'reminders', label: t('Reminders'), icon: 'alarm-outline', badge: items.filter((r) => !r.done).length || undefined },
          { value: 'countdowns', label: t('Countdowns'), icon: 'hourglass-outline', badge: upcomingCount || undefined },
        ]}
      />
      </TourSpot>

      {view === 'countdowns' ? (
        <CountdownsBody onAdd={addCountdown} />
      ) : (
      <>
      {/* Lists */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingEnd: space.lg }} style={{ marginHorizontal: -2 }}>
        {lists.map((l) => {
          const on = l.id === activeId;
          const n = counts(l.id);
          return (
            <Press
              key={l.id}
              onPress={() => (on ? listOptions() : setList(l.id))}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.list, { backgroundColor: on ? c.accent : c.surface, borderColor: on ? c.accent : c.border }]}>
              {l.icon ? <Glyph value={l.icon} size={14} color={on ? c.accentText : c.text} /> : null}
              <Text variant="small" color={on ? c.accentText : c.text} style={{ fontWeight: '600' }}>
                {listLabel(l)}
              </Text>
              {n > 0 && (
                <Text variant="small" color={on ? c.accentText : c.textMuted}>
                  {n}
                </Text>
              )}
            </Press>
          );
        })}
        {newList === null ? (
          <Press onPress={() => setNewList('')} accessibilityLabel={t('New list')} style={[styles.list, { borderColor: c.border, borderStyle: 'dashed' }]}>
            <Icon name="add" size={15} color={c.textMuted} />
            <Text variant="small" tone="muted" style={{ fontWeight: '600' }}>
              {t('New list')}
            </Text>
          </Press>
        ) : (
          <View style={[styles.list, { borderColor: c.accent, paddingEnd: 4 }]}>
            <TextInput
              autoFocus
              value={newList}
              onChangeText={setNewList}
              onSubmitEditing={createList}
              onBlur={createList}
              placeholder={t('List name')}
              placeholderTextColor={c.textFaint}
              style={[font.small, { width: 120, color: c.text, fontFamily: fonts.text(500), outlineStyle: 'none' } as object]}
            />
          </View>
        )}
      </ScrollView>

      {/* Type straight into the list; Details opens the full form. */}
      <InlineAdd ref={inline} listId={addTo} shopping={isShopping} onDetails={(draft) => setSheet({ open: true, draft })} />

      {!isShopping && allOpen.length > 0 && (
        <View style={styles.summary} accessibilityRole="tablist">
          {(
            [
              ['today', t('{n} today', { n: allOpen.filter(FILTERS.today).length })],
              ['scheduled', t('{n} scheduled', { n: allOpen.filter(FILTERS.scheduled).length })],
              ['flagged', t('{n} flagged', { n: allOpen.filter(FILTERS.flagged).length })],
              [null, t('{n} all', { n: allOpen.length })],
            ] as [Filter | null, string][]
          ).map(([f, label]) => {
            const on = filter === f;
            return (
              <Press key={f ?? 'all'} haptic={false} onPress={() => setFilter(on ? null : f)} hitSlop={8} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                <Text variant="small" color={on ? c.accentInk : c.textMuted} style={{ fontWeight: on ? '700' : '500' }}>
                  {label}
                </Text>
              </Press>
            );
          })}
        </View>
      )}

      {allOpen.length === 0 && done.length === 0 ? (
        <Empty
          icon={isShopping ? 'cart-outline' : 'notifications-outline'}
          title={isShopping ? t('The list is empty') : t('Nothing to remember')}
          body={isShopping ? t('Add items as you think of them. Tick them off in the shop.') : t('Add anything you don’t want to forget. Add a day or time to get an alert.')}
        />
      ) : (
        isShopping ? (
          aisles.map((a) => (
            <View key={a.id} style={{ gap: space.xs }}>
              <Text variant="section" accessibilityRole="header" style={styles.aisle}>
                {a.icon} {t(a.label)} <Text variant="label" tone="muted">{a.items.filter((r) => !r.done).length || ''}</Text>
              </Text>
              <Card padded={false} style={{ paddingHorizontal: space.lg, overflow: 'hidden' }}>
                {a.items.map((r, i) => (
                  <ReminderRow key={r.id} item={r} shopping last={i === a.items.length - 1} onOpen={(item) => setSheet({ open: true, item })} onLongPress={moveAisle} />
                ))}
              </Card>
            </View>
          ))
        ) : open.length > 0 ? (
          <Card padded={false} style={{ paddingHorizontal: space.lg, overflow: 'hidden' }}>
            {open.map((r, i) => (
              <ReminderRow key={r.id} item={r} last={i === open.length - 1} onOpen={(item) => setSheet({ open: true, item })} />
            ))}
          </Card>
        ) : (
          <Text tone="muted" style={{ textAlign: 'center', paddingVertical: space.lg }}>
            {t('Nothing here.')}
          </Text>
        )
      )}

      {done.length > 0 && (
        <Section
          title={t('Done · {n}', { n: done.length })}
          right={
            <View style={{ flexDirection: 'row', gap: space.lg }}>
              {!isShopping && (
                <Press onPress={() => setShowDone(!showDone)} hitSlop={8}>
                  <Text variant="small" tone="muted">
                    {showDone ? t('Hide') : t('Show')}
                  </Text>
                </Press>
              )}
              <Press onPress={clear} hitSlop={8}>
                <Text variant="small" color={c.accentInk} style={{ fontWeight: '600' }}>
                  {t('Clear')}
                </Text>
              </Press>
            </View>
          }>
          {showDone && !isShopping && (
            <Card padded={false} style={{ paddingHorizontal: space.lg, overflow: 'hidden' }}>
              {done.map((r, i) => (
                <ReminderRow key={r.id} item={r} last={i === done.length - 1} onOpen={(item) => setSheet({ open: true, item })} />
              ))}
            </Card>
          )}
        </Section>
      )}
      </>
      )}
    </Screen>
    {/* Within thumb reach, just above the tab bar. */}
    {view === 'countdowns' ? (
      <Fab label={t('Add countdown')} onPress={addCountdown} menu={() => [addItem('countdown', t('New countdown'), 'hourglass-outline', addCountdown), addItem('note', t('New note'), 'document-text-outline', addNote)]} />
    ) : (
      <Fab label={isShopping ? t('Add an item') : t('Add a reminder')} onPress={() => inline.current?.focus()} menu={() => [addItem('reminder', t('New reminder'), 'alarm-outline', () => inline.current?.focus()), addItem('list', t('New list'), 'list-outline', () => setNewList('')), addItem('note', t('New note'), 'document-text-outline', addNote)]} />
    )}
    </>
  );
}

type Filter = 'today' | 'scheduled' | 'flagged';

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: space.lg, paddingHorizontal: 4 },
  aisle: { marginTop: space.xs },
  addField: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, height: 46, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  notesBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1 },
  list: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1 },
});
