import { describe, expect, it } from '@jest/globals';

import { textEms, titleSize } from '../titleSize';

/** What these titles really take in the headings' font (Inter SemiBold), in ems. */
const REAL: Record<string, number> = {
  Monday: 3.92, Wednesday: 5.76, Tomorrow: 5.03, Mañana: 3.85, mercoledì: 5.15, Çarşamba: 4.78, понедельник: 6.61, воскресенье: 6.49, 月曜日: 3, 월요일: 3, 星期一: 3,
};

describe('Today’s big title', () => {
  it('knows how much room a title needs', () => {
    for (const [word, ems] of Object.entries(REAL)) expect(textEms(word)).toBeGreaterThanOrEqual(ems);
  });

  // "Monday" with plans was "Mond…" on every iPhone: an M is wider than the average letter.
  it('is never cut off, down to the narrowest iPhone in English', () => {
    for (const room of [100, 126, 182, 208, 266]) {
      for (const word of ['Monday', 'Wednesday', 'Tomorrow', '月曜日']) {
        const size = titleSize(word, room);
        expect(REAL[word] * size - [...word].length).toBeLessThanOrEqual(room);
      }
    }
  });

  it('stays as big as it was where it fits', () => {
    expect(titleSize('Today', 266)).toBe(60);
    expect(titleSize('Friday', 182)).toBe(49);
    expect(titleSize('Saturday', 182)).toBe(37);
  });
});
