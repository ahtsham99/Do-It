import { useLocalSearchParams } from 'expo-router';

/**
 * What a link (or the page before) asked this page for, as plain text:
 * `?title=Gym&time=07:00`. Anyone can send a link, so check a date or a time
 * before using it (`isDayKey`, `isTimeKey`).
 *
 * A link that says the same thing twice ("?title=a&title=b") hands over a list,
 * which no page expects. The first one counts.
 */
export function useLinkParams<Name extends string>(): { [K in Name]?: string } {
  const params = useLocalSearchParams<Record<string, string | string[]>>();
  return Object.fromEntries(Object.entries(params).map(([name, v]) => [name, Array.isArray(v) ? v[0] : v])) as { [K in Name]?: string };
}
