/** Fits every time on a 24-hour clock and in English ("10:30am"). */
export const TIME_W = 56;

/**
 * How wide a day's column of times is. Other languages write longer ones
 * ("오전 10:30", "10:30 a. m."), and a time should never be cut off. A rough
 * guess from the letters is enough, and saves measuring on the screen.
 */
export function timeWidth(labels: string[]) {
  const guess = (label: string) =>
    [...label].reduce((w, ch) => w + (ch >= '\u2E80' ? 13 : /[MWm]/.test(ch) ? 11.5 : /[A-Z]/.test(ch) ? 9.5 : /[\s.:]/.test(ch) ? 4 : /\d/.test(ch) ? 8 : 7), 0);
  return Math.round(Math.min(76, Math.max(TIME_W, ...labels.map(guess))));
}
