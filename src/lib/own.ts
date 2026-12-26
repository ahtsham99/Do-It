/**
 * Looks something up by a name that didn't come from the app itself (typed in,
 * from a link, or from a backup file).
 *
 * Every plain object also answers to a few built-in names, so `table[name]`
 * hands back a function for "constructor" and the whole app goes blank. This
 * only ever finds what the table itself lists.
 */
export function own<T>(table: Readonly<Record<string, T>>, name: unknown): T | undefined {
  return typeof name === 'string' && Object.prototype.hasOwnProperty.call(table, name) ? table[name] : undefined;
}
