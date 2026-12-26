import { describe, expect, it } from '@jest/globals';

import { to24hText } from '../to24hText';

describe('to24hText', () => {
  it('rewrites am and pm for people who use the 24-hour clock', () => {
    const cases = [
      ['eat at 6:00pm', 'eat at 18:00'],
      ['gym 7-8:30am', 'gym 07:00-08:30'],
      ['gym 7am - 8:30 pm', 'gym 07:00-20:30'],
      ['meet 11–1pm', 'meet 11:00–13:00'],
      ['610am', '06:10'],
      ['nap 5.20 am', 'nap 05:20'],
      ['read pages 10-20', 'read pages 10-20'],
      ['at 99pm', 'at 99pm'],
    ];
    for (const [typed, shown] of cases) expect([typed, to24hText(typed)]).toEqual([typed, shown]);
  });

  // It runs on every letter typed. Spaces after a number used to take four times as long for twice as many.
  it('doesn’t slow down on a long paste', () => {
    const start = Date.now();
    to24hText(`a 1${' '.repeat(100_000)}b`);
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
