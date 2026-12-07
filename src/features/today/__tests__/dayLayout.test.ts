import { describe, expect, it } from '@jest/globals';

import { layoutDay } from "../dayLayout";

const opts = { from: 5 * 60, to: 24 * 60, track: 300, minHeight: 20, gap: 2 };
const overlaps = (
  a: { top: number; height: number },
  b: { top: number; height: number },
) => a.top < b.top + b.height && b.top < a.top + a.height;

describe("layoutDay", () => {
  it("keeps short back-to-back plans apart and at least minHeight tall", () => {
    // 05:15, 05:30, 05:45 with no length, then a 15 minute plan: the case from the screenshot.
    const { placed } = layoutDay(
      [
        { start: 315 },
        { start: 330 },
        { start: 345 },
        { start: 360, duration: 15 },
      ],
      opts,
    );
    placed.forEach((p) => expect(p.height).toBeGreaterThanOrEqual(20));
    placed.forEach((p) => expect(p.lanes).toBe(1));
    for (let i = 1; i < placed.length; i++)
      expect(overlaps(placed[i - 1], placed[i])).toBe(false);
  });

  it("puts plans that really overlap side by side", () => {
    const { placed } = layoutDay(
      [
        { start: 540, duration: 480 },
        { start: 720, duration: 30 },
      ],
      opts,
    );
    expect(placed.map((p) => [p.lane, p.lanes])).toEqual([
      [0, 2],
      [1, 2],
    ]);
  });

  it("stays proportional when nothing is cramped", () => {
    const { placed, height, y } = layoutDay(
      [{ start: 600, duration: 120 }],
      opts,
    );
    expect(height).toBe(300);
    expect(placed[0].top).toBeCloseTo(((600 - 300) / (19 * 60)) * 300);
    expect(y(opts.to)).toBe(300);
  });

  it("stretches the timeline and keeps hour labels in order", () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      start: 600 + i * 10,
      duration: 10,
    }));
    const { placed, height, y } = layoutDay(many, opts);
    expect(height).toBeGreaterThan(300);
    for (let i = 1; i < placed.length; i++)
      expect(placed[i].top).toBeGreaterThanOrEqual(
        placed[i - 1].top + placed[i - 1].height,
      );
    expect(y(660)).toBeGreaterThan(y(600));
    expect(y(720)).toBeLessThanOrEqual(y(780));
  });
});
