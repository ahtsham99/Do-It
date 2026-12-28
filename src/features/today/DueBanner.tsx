import { router, useSegments } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Animated as RNAnimated, ScrollView, Settings, StyleSheet, View } from 'react-native';
import Animated, { FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Glyph, Icon, Press, Text, type IconName } from '@/components/ui';
import { completeTask } from '@/features/nudges/celebrate';
import { dueSince } from '@/features/nudges/due';
import { missTask } from '@/features/nudges/missed';
import { laterTask } from '@/features/nudges/later';
import { headed, pick } from '@/features/nudges/messages';
import { useNudges } from '@/features/nudges/useNudges';
import { useTourOpen } from '@/features/tour/tour';
import { laterReminder, useDueReminders } from '@/features/reminders/DueReminders';
import { whenLabel } from '@/features/reminders/logic';
import { formatTime } from '@/lib/dates';
import { scrolledX, t } from '@/lib/i18n';
import { toggleReminder } from '@/store/actions/reminders';
import { closeAlert } from '@/store/actions/tasks';
import { useSettings } from '@/store/hooks';
import { radius, space, useTheme } from '@/theme';

import { useSlideUp } from './slideUp';
import { setWaiting, tuck, useTucked } from './tucked';

interface Alert {
  /** The plan or reminder and when it went off, so one that comes back after a snooze is a new alert. */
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
  return useMemo(() => {
    const out: Alert[] = [];
    for (const o of n.dueReminders) {
      // "It’s time for:" on top, then the plan's name.
      const { title, body } = headed(o.task.title, pick(o.task.time ? 'remindNow' : 'remindToday', tone, o.task.id));
      out.push({
        key: `${o.task.id}:${dueSince(o.task, n.today, n.now.getTime())}`,
        icon: 'alarm-outline',
        glyph: o.task.icon,
        title: `⏳ ${title}`,
        body,
        when: o.task.time ? formatTime(o.task.time, use24h) : t('Today'),
        open: () => router.push({ pathname: '/task', params: { id: o.task.id, day: o.day } }),
        done: () => completeTask(o.task, o.day),
        later: () => laterTask(o),
        missed: () => missTask(o.task, o.day),
        dismiss: () => closeAlert(o.task.id),
      });
    }
    for (const r of items) {
      out.push({
        key: `ri:${r.id}:${r.snoozedUntil ?? r.remindAt}`,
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
  }, [n.dueReminders, n.today, n.now, items, tone, use24h]);
}

/**
 * The "Due now" alert, pinned at the top of every tab like a notification.
 * It stays until it's dealt with: Done, Later, Missed, or ✕ (this one is over).
 * Slide it up and it only gets out of the way: a bell at the top of each tab
 * says how many are waiting, and a tap on it brings them back down.
 * When several are due they stack, and you swipe between them.
 */
export function DueBanner() {
  const segments = useSegments();
  const alerts = useDueAlerts();
  const tucked = useTucked();
  const touring = useTourOpen();
  const fresh = alerts.filter((a) => !tucked.has(a.key));

  // Something new brings the banner back down, so the bell only shows once all of them are tucked away.
  const waiting = fresh.length || touring ? 0 : alerts.length;
  useEffect(() => setWaiting(waiting), [waiting]);

  // Only over the tabs: not over editors, sheets or onboarding.
  // Kept out of the app tour too, so it doesn't sit behind the tips; it comes back when the tour ends.
  if (segments[0] !== '(tabs)' || fresh.length === 0 || touring) return null;
  // What's new comes first, then the ones that were tucked away.
  const shown = fresh.length < alerts.length ? [...fresh, ...alerts.filter((a) => tucked.has(a.key))] : alerts;
  return <Banner alerts={shown} />;
}

// TEST BUILD ONLY. -dueAt 360: the alert half-way down, where the simulator's finger can reach it.
// Without it, it's where it belongs, and a finger anywhere on the page slides it.
const dueAt = Number(Settings.get('dueAt') ?? 0);
// -lag 170: a slow phone. The words come in that many ms after the alert (kept for the next launches).
const lag = Number(Settings.get('lag') ?? 0);
if (lag) Settings.set({ lag });

function Banner({ alerts }: { alerts: Alert[] }) {
  const insets = useSafeAreaInsets();
  const { c, dark } = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const slide = useSlideUp(() => tuck(alerts.map((a) => a.key)), width > 0);

  const at = Math.min(index, alerts.length - 1);
  const bg = dark ? '#262628' : c.surface;
  const many = alerts.length > 1;
  const top = dueAt || insets.top + 4;

  return (
    <>
    {!dueAt && <View {...slide.panHandlers} style={StyleSheet.absoluteFill} />}
    <Animated.View exiting={FadeOutUp.duration(200)} pointerEvents="box-none" style={[styles.host, { top }]}>
      <RNAnimated.View {...slide.panHandlers} onLayout={(e) => slide.measure(e, top)} onAccessibilityEscape={slide.away} style={[styles.inner, slide.style]}>
        {many && <View style={[styles.under, { backgroundColor: dark ? '#2E2E30' : c.surfaceAlt, borderColor: c.border }]} />}
        <View style={[styles.shadow, { backgroundColor: bg, shadowOpacity: dark ? 0.55 : 0.16 }]}>
          <View onLayout={({ nativeEvent: { layout } }) => (lag ? setTimeout(() => setWidth(layout.width), lag) : setWidth(layout.width))} style={[styles.card, { borderColor: dark ? 'rgba(255,255,255,0.08)' : c.border }]}>
            {width > 0 && (
              <ScrollView
                horizontal
                pagingEnabled
                scrollEnabled={many}
                showsHorizontalScrollIndicator={false}
                scrollEventThrottle={32}
                onScroll={(e) => setIndex(Math.round(scrolledX(e.nativeEvent) / width))}>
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
            {/* A handle, to show it slides. */}
            <View style={[styles.handle, { backgroundColor: dark ? 'rgba(255,255,255,0.24)' : c.border }]} />
          </View>
        </View>
      </RNAnimated.View>
    </Animated.View>
    </>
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
  card: { borderRadius: radius.xl, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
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
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 6, marginBottom: 5 },
});
