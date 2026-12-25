import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Checkbox, Icon, Press, Section, Text } from '@/components/ui';
import { completeTask } from '@/features/nudges/celebrate';
import { daysOverdue, type Occurrence } from '@/features/tasks/logic';
import { PlanIcon } from '@/features/tasks/PlanIcon';
import { formatDay } from '@/lib/dates';
import { deleteTask, moveToToday, skipOccurrence } from '@/store/actions/tasks';
import { useSettings } from '@/store/hooks';
import { SERIF, radius, space, useTheme } from '@/theme';
import { t } from '@/lib/i18n';

/**
 * Plans from earlier days that never got done: do them, move them to today,
 * or let them go — right on the Plan page.
 */
export function FromEarlier({ items }: { items: Occurrence[] }) {
  const { why } = useSettings();
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  if (items.length === 0) return null;
  const movable = items.filter((o) => o.task.repeat === 'none');
  // Folded into one quiet line until you want to deal with them.
  const line = (
    <Press onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={[styles.line, { borderTopColor: c.border }]}>
      <Icon name="time-outline" size={16} color={c.danger} />
      <Text numberOfLines={1} tone="muted" style={{ flex: 1, fontSize: 14 }}>
        {t('{n} from earlier', { n: items.length })}
        {!open ? ` · ${items[0].task.title}` : ''}
      </Text>
      <Text variant="small" color={c.accentInk} style={{ fontWeight: '600' }}>
        {open ? t('Hide') : t('Review')} {open ? '' : '›'}
      </Text>
    </Press>
  );
  if (!open) return line;
  return (
    <View style={{ gap: space.sm }}>
    {line}
    <Section
      right={movable.length > 1 ? <Button small kind="secondary" label={t('All to today')} onPress={() => moveToToday(movable.map((o) => o.task.id))} style={{ height: 32 }} /> : undefined}>
      {/* Your why, from your profile: a reminder of what this is all for. */}
      {why.trim() ? (
        <Text style={{ fontFamily: SERIF, fontStyle: 'italic', fontSize: 19, lineHeight: 25, color: c.textMuted, marginBottom: space.sm }}>
          “{why.trim()}”
        </Text>
      ) : null}
      <Card padded={false} style={{ paddingHorizontal: space.lg }}>
        {items.map((o, i) => (
          <Leftover key={o.task.id + o.day} occ={o} last={i === items.length - 1} />
        ))}
      </Card>
    </Section>
    </View>
  );
}

function Leftover({ occ, last }: { occ: Occurrence; last: boolean }) {
  const { c } = useTheme();
  const { task, day } = occ;
  return (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      <Checkbox checked={false} onToggle={() => completeTask(task, day)} label={t('Complete {title}', { title: task.title })} />
      <PlanIcon task={task} size={20} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={2} style={{ fontWeight: '500' }}>
          {task.title}
        </Text>
        <Text variant="small" tone="danger">
          {formatDay(day)} · {t('{n}d ago', { n: daysOverdue(day) })}
        </Text>
      </View>
      {task.repeat === 'none' && (
        <Press onPress={() => moveToToday([task.id])} style={[styles.act, { backgroundColor: c.accentSoft }]} accessibilityLabel={t('Move {title} to today', { title: task.title })}>
          <Text variant="small" tone="accent" style={{ fontWeight: '700' }}>
            {t('Today')}
          </Text>
        </Press>
      )}
      <Press
        onPress={() => (task.repeat === 'none' ? deleteTask(task.id) : skipOccurrence(task, day))}
        style={[styles.act, { backgroundColor: c.surfaceAlt }]}
        accessibilityLabel={t('Let {title} go', { title: task.title })}>
        <Icon name="close" size={16} color={c.textMuted} />
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 32, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md },
  act: { height: 32, paddingHorizontal: 10, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
});
