import { describe, expect, it } from '@jest/globals';

import { formatTimeRange } from '@/lib/timeRange';

describe('formatTimeRange', () => {
  it('shows start–end when the plan has a length', () => {
    expect(formatTimeRange('09:00', 115, true)).toBe('09:00–10:55');
  });
  it('shows just the start without a length', () => {
    expect(formatTimeRange('09:00', null, true)).toBe('09:00');
    expect(formatTimeRange('09:00', 0, true)).toBe('09:00');
  });
});
