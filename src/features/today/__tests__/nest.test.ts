import { describe, expect, it } from '@jest/globals';

import { freeBefore, nestTimed, type Timed } from '../nest';

const id = (x: Timed) => x;
const day: (Timed & { n: string })[] = [
  { n: 'wake', time: '05:30' },
  { n: 'tahajjud', time: '05:50' },
  { n: 'work', time: '07:00', duration: 570 },
  { n: 'break 1', time: '09:30' },
  { n: 'break 2', time: '12:30', duration: 30 },
  { n: 'isha', time: '21:30' },
  { n: 'sleep', time: '23:00' },
];

describe('nestTimed', () => {
  it('puts plans inside a longer plan into its card', () => {
    const nodes = nestTimed(day, id);
    expect(nodes.map((x) => x.item.n)).toEqual(['wake', 'tahajjud', 'work', 'isha', 'sleep']);
    expect(nodes[2].children.map((x) => x.n)).toEqual(['break 1', 'break 2']);
  });

  it('counts only real gaps as free time', () => {
    const nodes = nestTimed(day, id);
    expect(freeBefore(nodes, id)).toEqual([0, 20, 70, 300, 90]);
  });

  it('leaves a plan that runs past the end on its own', () => {
    const nodes = nestTimed(
      [
      { time: '09:00', duration: 60 },
      { time: '09:30', duration: 60 },
      ],
      id,
    );
    expect(nodes).toHaveLength(2);
    expect(nodes.every((x) => x.children.length === 0)).toBe(true);
    expect(freeBefore(nodes, id)).toEqual([0, 0]);
  });

  it('nests a shorter plan that starts at the same time, longest first', () => {
    const nodes = nestTimed(
      [
      { time: '09:00', duration: 15 },
      { time: '09:00', duration: 120 },
      ],
      id,
    );
    expect(nodes).toHaveLength(1);
    expect(nodes[0].item.duration).toBe(120);
    expect(nodes[0].children).toHaveLength(1);
  });

  it('does not nest a plan at the exact end time', () => {
    const nodes = nestTimed([{ time: '09:00', duration: 60 }, { time: '10:00' }], id);
    expect(nodes).toHaveLength(2);
  });

  it('only nests one level deep', () => {
    const nodes = nestTimed(
      [
      { time: '08:00', duration: 480 },
      { time: '09:00', duration: 120 },
      { time: '09:30', duration: 15 },
      ],
      id,
    );
    expect(nodes).toHaveLength(1);
    expect(nodes[0].children).toHaveLength(2);
  });
});
