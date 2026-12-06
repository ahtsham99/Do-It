import { addDays, combine, formatTime, todayKey } from '@/lib/dates';
import { t, tn } from '@/lib/i18n';
import type { AppState } from '@/store/types';

import { occurrence, whenLabel } from './logic';

/** Alerts are only planned this far ahead (the app reschedules every time it opens). */
const HORIZON_DAYS = 60;

/** Choices on the countdown sheet: days before (0 = on the day), or null for none. */
export const ALERT_CHOICES: (number | null)[] = [null, 0, 1, 2, 7];

export function alertLabel(alert: number | null | undefined) {
  if (alert == null) return t('None');
  if (alert === 0) return t('On the day');
  if (alert === 7) return t('1 week before');
  return tn(alert, '{n} day before', '{n} days before');
}

/**
 * One notification per countdown that has an alert: at its time (or the
 * morning prompt time when it has none) on the day, or that many days before.
 * Repeating countdowns get the alert for their next occurrence.
 */
export function planCountdownAlerts(state: AppState, now = new Date()) {
  const today = todayKey();
  const { settings } = state;
  const out: { id: string; date: Date; title: string; body: string; url: string }[] = [];
  for (const c of state.countdowns) {
    if (c.deletedAt || c.alert == null) continue;
    let { start, end } = occurrence(c, today);
    let at = combine(addDays(start, -c.alert), c.time ?? settings.dailyPromptTime);
    // Already alerted for this one: a repeating countdown moves on to the next.
    if (at <= now && (c.repeat ?? 'none') !== 'none') {
      ({ start, end } = occurrence(c, addDays(end, 1)));
      at = combine(addDays(start, -c.alert), c.time ?? settings.dailyPromptTime);
    }
    if (at <= now || at.getTime() > now.getTime() + HORIZON_DAYS * 86_400_000) continue;
    const title =
      c.alert === 0
        ? c.time
          ? t('{title} at {time}', { title: c.title, time: formatTime(c.time, settings.use24h) })
          : `${t('Today')} ${t('is {title}', { title: c.title })}`
        : `${c.alert} ${tn(c.alert, 'day to {title}', 'days to {title}', { title: c.title })}`;
    const when = whenLabel(c, settings.use24h, start);
    out.push({ id: `countdown-${c.id}-${start}`, date: at, title, body: c.subtitle ? `${c.subtitle} · ${when}` : when, url: `/countdown?id=${c.id}` });
  }
  return out;
}
