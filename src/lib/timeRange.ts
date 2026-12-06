import { addMinutesToTime, formatTime, type TimeKey } from '@/lib/dates';

/** "09:00–10:55" when the plan has a length, else just "09:00". */
export function formatTimeRange(time: TimeKey, duration: number | null | undefined, use24h?: boolean) {
  return duration && duration > 0 ? `${formatTime(time, use24h)}–${formatTime(addMinutesToTime(time, duration), use24h)}` : formatTime(time, use24h);
}
