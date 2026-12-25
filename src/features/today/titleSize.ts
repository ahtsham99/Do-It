/** Letters in the headings' font, by the room they take: an m needs three times as much as an i, a Chinese or Korean letter more than either. */
const FULL = /[\u1100-\u11ff\u2e80-\u9fff\uac00-\ud7af\uff00-\uff60]/;
const WIDE = /[mwMWжмфшщыюЖМФШЩЫЮ]/;
const NARROW = /[fijlrtI1 .,:·'’-]/;

/** About how wide a heading is, in ems. A little generous, never less than it takes. */
export function textEms(text: string) {
  let ems = 0;
  for (const ch of text) ems += FULL.test(ch) ? 1.02 : WIDE.test(ch) ? 0.92 : NARROW.test(ch) ? 0.38 : ch !== ch.toLowerCase() ? 0.74 : 0.62;
  return ems;
}

/**
 * How big Today's title can be in `room` points without being cut off
 * ("Mond…", "月曜…"). Its letters sit 1 point closer together than usual.
 */
export function titleSize(text: string, room: number) {
  const length = [...text].length;
  const usual = Math.round((room - 6) / (length * 0.6));
  const fits = Math.floor((room + length) / textEms(text));
  return Math.max(18, Math.min(60, usual, fits));
}
