import { router } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';

import { useGoneItem } from '@/hooks/useGoneItem';
import { useLinkParams } from '@/hooks/useLinkParams';
import { ColorPicker, DateTimeField, PremiumColorDots } from '@/components/pickers';
import { Card, Chip, Field, Glyph, Icon, type IconName, Label, Press, SheetHeader, Text, TextInput, showDialog, SheetScreen, resolveFont } from '@/components/ui';
import { ALERT_CHOICES, alertLabel } from '@/features/countdowns/alerts';
import { openIconPicker } from '@/features/icons/iconPick';
import { CATEGORY_DEFAULTS, DEFAULT_CATEGORIES, countdownLabel, daysUntil } from '@/features/countdowns/logic';
import { addDays, todayKey, type DayKey, type TimeKey } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { own } from '@/lib/own';
import { addCountdown, deleteCountdown, updateCountdown } from '@/store/actions/countdowns';
import { useCountdowns, useSettings } from '@/store/hooks';
import { useStore } from '@/store/store';
import type { CountdownRepeat } from '@/store/types';
import { SWATCHES, radius, space, textOn, useTheme } from '@/theme';

const REPEAT_CHOICES: CountdownRepeat[] = ['none', 'weekly', 'monthly', 'yearly'];
const repeatLabel = (r: CountdownRepeat) =>
  r === 'weekly' ? t('Every week') : r === 'monthly' ? t('Every month') : r === 'yearly' ? t('Every year') : t('Never');

/**
 * Add / edit a countdown. Compact: an icon tile (tap for Colour or Icon) next
 * to the title and subtitle, then the date with optional time and end date,
 * then alerts, repeat and category.
 */
export default function CountdownEditor() {
  const { c, paint, fonts } = useTheme();
  const { use24h, notificationsEnabled } = useSettings();
  const { id } = useLinkParams<'id'>();
  const existing = useStore((s) => s.countdowns.find((x) => x.id === id && !x.deletedAt));
  useGoneItem(id, !!existing, '/countdowns');
  const all = useCountdowns();

  const [title, setTitle] = useState(existing?.title ?? '');
  const [subtitle, setSubtitle] = useState(existing?.subtitle ?? '');
  const [date, setDate] = useState<DayKey>(existing?.date ?? addDays(todayKey(), 14));
  const [time, setTime] = useState<TimeKey | null>(existing?.time ?? null);
  const [endDate, setEndDate] = useState<DayKey | null>(existing?.endDate ?? null);
  const [repeat, setRepeat] = useState<CountdownRepeat>(existing?.repeat ?? 'none');
  // New countdowns tell you on the day; existing ones keep what they had.
  const [alert, setAlert] = useState<number | null>(existing ? (existing.alert ?? null) : 0);
  const [category, setCategory] = useState(existing?.category ?? t('Exams'));
  const [icon, setIcon] = useState<string>(existing?.icon ?? CATEGORY_DEFAULTS.Exams.icon);
  const [color, setColor] = useState(existing?.color ?? CATEGORY_DEFAULTS.Exams.color);
  const [touchedLook, setTouchedLook] = useState(!!existing);
  const [touchedRepeat, setTouchedRepeat] = useState(!!existing);
  const [showColours, setShowColours] = useState(false);
  const [adding, setAdding] = useState(false);
  const [custom, setCustom] = useState('');

  const categories = useMemo(
    () => [...new Set([...DEFAULT_CATEGORIES, ...all.map((x) => x.category), category])],
    [all, category],
  );

  const chooseCategory = (cat: string) => {
    setCategory(cat);
    // Until the user picks their own look, follow the category's default.
    const d = own(CATEGORY_DEFAULTS, cat);
    if (d && !touchedLook) {
      setIcon(d.icon);
      setColor(d.color);
    }
    // Birthdays come round every year.
    if (!touchedRepeat) setRepeat(cat === 'Birthdays' ? 'yearly' : 'none');
  };
  const addCategory = () => {
    const v = custom.trim();
    if (v) chooseCategory(v);
    setCustom('');
    setAdding(false);
  };

  const pickColour = (v: string) => (setColor(v), setTouchedLook(true));
  const changeDate = (v: DayKey) => {
    setDate(v);
    // Keep the end after the start.
    if (endDate && endDate <= v) setEndDate(addDays(v, 1));
  };
  const changeEnd = (v: DayKey) => setEndDate(v > date ? v : addDays(date, 1));

  const openLook = () =>
    showDialog({
      title: t('Style'),
      actions: [
        { label: t('Colour'), onPress: () => setShowColours(true) },
        { label: t('Icon'), onPress: () => openIconPicker({ kind: 'countdown', value: icon, color: paint(color), onPick: (v) => (setIcon(v), setTouchedLook(true)) }) },
      ],
    });
  const chooseAlert = () =>
    showDialog({
      title: t('Alerts'),
      actions: ALERT_CHOICES.map((a) => ({ label: `${a === alert ? '✓ ' : ''}${alertLabel(a)}`, onPress: () => setAlert(a) })),
    });
  const chooseRepeat = () =>
    showDialog({
      title: t('Repeat'),
      actions: REPEAT_CHOICES.map((r) => ({ label: `${r === repeat ? '✓ ' : ''}${repeatLabel(r)}`, onPress: () => (setRepeat(r), setTouchedRepeat(true)) })),
    });

  const canSave = title.trim().length > 0;
  const close = () => (router.canGoBack() ? router.back() : router.replace('/countdowns'));
  const save = () => {
    if (!canSave) return;
    const data = { title: title.trim(), subtitle: subtitle.trim() || undefined, date, time, endDate, repeat, alert, category, icon, color };
    if (existing) updateCountdown(existing.id, data);
    else addCountdown(data);
    close();
  };

  const preview = countdownLabel(daysUntil({ date, endDate, repeat }));
  const fill = paint(color, 'fill');
  const solid = /^#[0-9a-f]{6}$/i.test(fill) ? fill : c.accent;

  return (
    <SheetScreen>
      <View>
        <SheetHeader title={existing ? t('Edit countdown') : t('New countdown')} onSave={save} canSave={canSave} />
      </View>
      <ScrollView
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: space.lg, gap: space.md, paddingBottom: space.xxl * 2, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        {/* Icon tile + title + subtitle */}
        <Card style={styles.head}>
          <Press
            onPress={openLook}
            accessibilityRole="button"
            accessibilityLabel={t('Style')}
            style={[styles.tile, { backgroundColor: solid }]}>
            <Glyph value={icon} size={28} color={textOn(solid)} />
          </Press>
          <View style={{ flex: 1 }}>
            <TextInput
              placeholder={t('Counting down to…')}
              placeholderTextColor={c.textFaint}
              value={title}
              onChangeText={setTitle}
              returnKeyType="next"
              style={resolveFont([styles.title, { color: c.text }], fonts)}
            />
            <TextInput
              placeholder={t('Subtitle (optional)')}
              placeholderTextColor={c.textFaint}
              value={subtitle}
              onChangeText={setSubtitle}
              returnKeyType="done"
              style={resolveFont([styles.subtitle, { color: c.textMuted }], fonts)}
            />
          </View>
        </Card>

        {showColours && (
          <Card style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Label>{t('Colour')}</Label>
              <Press onPress={() => setShowColours(false)} hitSlop={10} accessibilityLabel={t('Done')}>
                <Text variant="small" tone="accent" style={{ fontWeight: '600' }}>
                  {t('Done')}
                </Text>
              </Press>
            </View>
            {/* Premium palette colours sit with the others, locked on the free plan. */}
            <ColorPicker colors={SWATCHES} value={color} onChange={pickColour}>
              <PremiumColorDots value={color} onChange={pickColour} />
            </ColorPicker>
          </Card>
        )}

        {/* When */}
        <Card style={{ paddingVertical: space.xs }}>
          <Row label={t('Date')} hint={`${preview.big} ${preview.small}`.trim()}>
            <DateTimeField mode="date" value={date} onChange={changeDate} />
          </Row>
          {time != null && (
            <Row label={t('Time')} onRemove={() => setTime(null)} last={endDate == null}>
              <DateTimeField mode="time" value={time} onChange={setTime} use24h={use24h} />
            </Row>
          )}
          {endDate != null && (
            <Row label={t('End date')} onRemove={() => setEndDate(null)} last={time != null}>
              <DateTimeField mode="date" value={endDate} onChange={changeEnd} />
            </Row>
          )}
          {/* An end date is no longer offered; one saved earlier still shows above so it can be changed or removed. */}
          {time == null && (
            <View style={{ flexDirection: 'row', gap: space.sm, paddingVertical: space.sm }}>
              <AddPill icon="time-outline" label={t('Add time')} onPress={() => setTime('09:00')} />
            </View>
          )}
        </Card>

        {/* Alerts and repeat */}
        <Card style={{ paddingVertical: space.xs }}>
          <Row icon="notifications-outline" label={t('Alerts')} onPress={chooseAlert}>
            <Value text={alertLabel(alert)} />
          </Row>
          <Row icon="repeat" label={t('Repeat')} hint={t('e.g. birthdays, anniversaries')} onPress={chooseRepeat} last>
            <Value text={repeatLabel(repeat)} />
          </Row>
        </Card>
        {alert != null && Platform.OS !== 'web' && !notificationsEnabled && (
          <Text variant="small" tone="muted" style={{ marginTop: -space.xs, marginHorizontal: space.xs }}>
            {t('Turn on notifications in Settings to get this reminder.')}
          </Text>
        )}

        {/* Category */}
        <View style={{ gap: space.xs }}>
          <Label>{t('Category')}</Label>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.sm }}>
            {categories.map((cat) => (
              <Chip key={cat} label={cat} selected={category === cat} onPress={() => chooseCategory(cat)} />
            ))}
            <Chip label={t('+ Add')} onPress={() => setAdding(true)} />
          </ScrollView>
          {adding && (
            <Field
              autoFocus
              placeholder={t('New category…')}
              value={custom}
              onChangeText={setCustom}
              returnKeyType="done"
              onSubmitEditing={addCategory}
              onBlur={() => !custom.trim() && setAdding(false)}
            />
          )}
        </View>

        {existing && (
          <Press
            onPress={() =>
              showDialog({
                title: t('Delete countdown?'),
                message: t('“{title}” will be removed.', { title: existing.title }),
                actions: [{ label: t('Delete'), destructive: true, onPress: () => (deleteCountdown(existing.id), close()) }],
              })
            }
            style={styles.delete}>
            <Icon name="trash-outline" size={16} color={c.danger} />
            <Text variant="small" tone="danger" style={{ fontWeight: '600' }}>
              {t('Delete countdown')}
            </Text>
          </Press>
        )}
      </ScrollView>
    </SheetScreen>
  );
}

/** One line in a card: label (and hint) on the left, a control on the right. */
function Row({
  label,
  hint,
  icon,
  onPress,
  onRemove,
  last,
  children,
}: {
  label: string;
  hint?: string;
  icon?: IconName;
  onPress?: () => void;
  onRemove?: () => void;
  last?: boolean;
  children: ReactNode;
}) {
  const { c } = useTheme();
  const body = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      {onRemove ? (
        <Press onPress={onRemove} hitSlop={8} accessibilityLabel={t('Remove')}>
          <Icon name="remove-circle" size={20} color={c.danger} />
        </Press>
      ) : icon ? (
        <Icon name={icon} size={20} color={c.textMuted} />
      ) : null}
      <View style={{ flex: 1 }}>
        <Text>{label}</Text>
        {hint ? (
          <Text variant="small" tone="muted">
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
  return onPress ? <Press onPress={onPress}>{body}</Press> : body;
}

function Value({ text }: { text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      <Text tone="muted">{text}</Text>
      <Icon name="chevron-forward" size={16} color={c.outline} />
    </View>
  );
}

function AddPill({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" style={[styles.pill, { backgroundColor: c.accentSoft }]}>
      <Icon name={icon} size={16} color={c.accentInk} />
      <Text variant="small" tone="accent" style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.sm + 2 },
  tile: { width: 60, height: 60, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 19, fontWeight: '600', paddingVertical: 4 },
  subtitle: { fontSize: 15, paddingVertical: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 50, paddingVertical: space.xs },
  pill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 38, borderRadius: radius.pill },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: space.md },
});
