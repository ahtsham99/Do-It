import { router, useSegments } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glyph, Icon, Press, Text, type IconName } from '@/components/ui';
import { completeTask } from '@/features/nudges/celebrate';
import { missTask } from '@/features/nudges/missed';
import { laterTask } from '@/features/nudges/later';
import { headed, pick } from '@/features/nudges/messages';
import { useNudges } from '@/features/nudges/useNudges';
import { useTourOpen } from '@/features/tour/tour';
import { laterReminder, useDueReminders } from '@/features/reminders/DueReminders';
import { whenLabel } from '@/features/reminders/logic';
import { formatTime } from '@/lib/dates';
import { t } from '@/lib/i18n';
import { toggleReminder } from '@/store/actions/reminders';
import { useSettings } from '@/store/hooks';
import { radius, space, useTheme } from '@/theme';

import { dismiss, useDismissed } from './dismissed';

interface Alert {
  key: string;
  icon: IconName;
  /** The plan's own icon, shown instead when it has one. */
  glyph?: string | null;
  title: string;
  body: string;
  when: string;
  open: () => void;
  done: () => void;
  later: () => void;
  /** Plans only: own that it didn't happen (closes it and counts it as missed). */
  missed?: () => void;
  dismiss?: () => void;
}

/** Everything due right now: plans whose reminder has gone off, then Reminders-tab items. */
function useDueAlerts(): Alert[] {
  const n = useNudges();
  const items = useDueReminders();
  const { tone, use24h } = useSettings();
  const closed = useDismissed();
  return useMemo(() => {
    const out: Alert[] = [];
    for (const o of n.dueReminders) {
      const key = `${o.task.id}:${n.today}`;
      if (closed.has(key)) continue;
      // "It’s time for:" on top, then the plan's name.
      const { title, body } = headed(o.task.title, pick(o.task.time ? 'remindNow' : 'remindToday', tone, o.task.id));
      out.push({
        key,
        icon: 'alarm-outline',
        glyph: o.task.icon,
        title: `⏳ ${title}`,
        body,
        when: o.task.time ? formatTime(o.task.time, use24h) : t('Today'),
        open: () => router.push({ pathname: '/task', params: { id: o.task.id, day: o.day } }),
        done: () => completeTask(o.task, o.day),
        later: () => laterTask(o),
        missed: () => missTask(o.task, o.day),
        dismiss: () => dismiss(key),
      });
    }
    for (const r of items) {
      out.push({
        key: `ri:${r.id}`,
        icon: 'notifications-outline',
        title: r.title,
        body: pick('remindAsked', tone, r.id),
        when: whenLabel(r.remindAt!, use24h),
        open: () => router.push({ pathname: '/reminder', params: { id: r.id } }),
        done: () => toggleReminder(r),
        later: () => laterReminder(r, use24h),
      });
    }
    return out;
    // `closed` is a stable Set; useDismissed re-renders us when it changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n.dueReminders, n.today, items, tone, use24h, closed.size]);
}

/**
 * The "Due now" alert, pinned at the top of every tab like a notification.
 * It stays until it's dealt with: Done, Later, Missed, or ✕ (hides it for today).
 * When several are due they stack, and you swipe between them.
 */
export function DueBanner() {
  const segments = useSegments();
  const alerts = useDueAlerts();
  const insets = useSafeAreaInsets();
  const { c, dark } = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const touring = useTourOpen();

  // Only over the tabs: not over editors, sheets or onboarding.
  // Kept out of the app tour too, so it doesn't sit behind the tips; it comes back when the tour ends.
  if (segments[0] !== '(tabs)' || alerts.length === 0 || touring) return null;
  const at = Math.min(index, alerts.length - 1);
  const bg = dark ? '#262628' : c.surface;
  const many = alerts.length > 1;

  return (
    <Animated.View
      entering={FadeInUp.duration(260)}
      exiting={FadeOutUp.duration(200)}
      pointerEvents="box-none"
      style={[styles.host, { top: insets.top + 4 }]}>
      <View style={styles.inner}>
        {many && <View style={[styles.under, { backgroundColor: dark ? '#2E2E30' : c.surfaceAlt, borderColor: c.border }]} />}
        <View style={[styles.shadow, { backgroundColor: bg, shadowOpacity: dark ? 0.55 : 0.16 }]}>
        <View
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={[styles.card, { borderColor: dark ? 'rgba(255,255,255,0.08)' : c.border }]}>
          {width > 0 && (
            <ScrollView
              horizontal
              pagingEnabled
              scrollEnabled={many}
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={32}
              // Right-to-left, a browser counts the scroll down from 0.
              onScroll={(e) => setIndex(Math.round(Math.abs(e.nativeEvent.contentOffset.x) / width))}>
              {alerts.map((a) => (
                <AlertView key={a.key} alert={a} width={width} />
              ))}
            </ScrollView>
          )}
          {many && (
            <Text variant="small" tone="muted" style={styles.count}>
              {t('{i} of {n} due · swipe for the next', { i: at + 1, n: alerts.length })}
            </Text>
          )}
        </View>
        </View>
      </View>
    </Animated.View>
  );
}

function AlertView({ alert: a, width }: { alert: Alert; width: number }) {
  const { c, dark } = useTheme();
  return (
    <View style={{ width, paddingHorizontal: 12, paddingTop: 11 }}>
      <View style={styles.top}>
        <Press haptic={false} onPress={a.open} style={styles.tap} accessibilityRole="button">
          <View style={[styles.icon, { backgroundColor: c.accent }]}>
            {a.glyph ? <Glyph value={a.glyph} size={20} color={c.accentText} /> : <Icon name={a.icon} size={20} color={c.accentText} />}
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.meta}>
              <Text style={[styles.label, { color: c.warning }]}>{t('Due now').toUpperCase()}</Text>
              <Text variant="small" tone="muted" numberOfLines={1} style={{ fontSize: 12, flexShrink: 1 }}>
                {a.when}
              </Text>
            </View>
            <Text numberOfLines={1} style={styles.title}>
              {a.title}
            </Text>
            <Text variant="small" tone="muted" numberOfLines={2} style={{ fontSize: 14 }}>
              {a.body}
            </Text>
          </View>
        </Press>
        {a.dismiss && (
          <Press onPress={a.dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('Dismiss')} style={[styles.close, { backgroundColor: dark ? '#3A3A3C' : c.surfaceAlt }]}>
            <Icon name="close" size={20} color={c.textMuted} />
          </Press>
        )}
      </View>
      <View style={styles.actions}>
        <Action label={t('Done')} icon="checkmark" onPress={a.done} primary />
        <Action label={t('Later')} icon="alarm-outline" onPress={a.later} soft={dark ? '#3A3A3C' : c.surfaceAlt} />
        {a.missed && <Action label={t('Missed')} icon="close" onPress={a.missed} soft={dark ? '#3A3A3C' : c.surfaceAlt} />}
      </View>
    </View>
  );
}

function Action({ label, icon, onPress, primary, soft }: { label: string; icon: IconName; onPress: () => void; primary?: boolean; soft?: string }) {
  const { c } = useTheme();
  return (
    <Press onPress={onPress} accessibilityRole="button" style={[styles.action, { backgroundColor: primary ? c.accent : soft }]}>
      <Icon name={icon} size={15} color={primary ? c.accentText : c.text} />
      <Text variant="small" color={primary ? c.accentText : c.text} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 50, elevation: 50 },
  inner: { width: '100%', maxWidth: 560, paddingHorizontal: 10 },
  under: { position: 'absolute', left: 22, right: 22, bottom: -7, height: 30, borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  shadow: { borderRadius: radius.xl, shadowColor: '#000', shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', paddingBottom: 10 },
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  tap: { flex: 1, flexDirection: 'row', gap: 10 },
  // Big enough to hit first time: 30pt circle (+10pt slop each side ≈ 50pt target).
  close: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginStart: 8, marginTop: -2, marginEnd: -2 },
  icon: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  label: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6 },
  title: { fontSize: 16, fontWeight: '600', marginTop: 1 },
  actions: { flexDirection: 'row', gap: 6, marginTop: 9 },
  action: { flex: 1, flexDirection: 'row', gap: 5, alignItems: 'center', justifyContent: 'center', height: 34, borderRadius: radius.pill },
  count: { textAlign: 'center', fontSize: 12, fontWeight: '600', marginTop: 7 },
});
