import { describe, expect, it } from '@jest/globals';

import { parseQuickAdd } from '../parseQuickAdd';

// 2026-11-29 is a Sunday.
const TODAY = '2026-11-29';
const p = (s: string) => parseQuickAdd(s, TODAY);

describe('parseQuickAdd', () => {
  it('understands the documented examples', () => {
    expect(p('Gym tomorrow at 7am')).toMatchObject({ title: 'Gym', date: '2026-11-30', time: '07:00' });
    expect(p('Dentist friday 3pm')).toMatchObject({ title: 'Dentist', date: '2026-12-04', time: '15:00' });
    expect(p('Read tonight')).toMatchObject({ title: 'Read', date: TODAY, time: '20:00' });
    expect(p('Pay rent next week')).toMatchObject({ title: 'Pay rent', date: '2026-12-06' });
    expect(p('Call mum 18:30')).toMatchObject({ title: 'Call mum', time: '18:30' });
    expect(p('Wake up at 5.20am')).toMatchObject({ title: 'Wake up', time: '05:20' });
  });

  it('reads time ranges and lengths', () => {
    expect(p('Gym 7-8am')).toMatchObject({ title: 'Gym', time: '07:00', duration: 60 });
    expect(p('Meeting 11-1pm')).toMatchObject({ title: 'Meeting', time: '11:00', duration: 120 });
    expect(p('Study 9:00-10:30')).toMatchObject({ title: 'Study', time: '09:00', duration: 90 });
    expect(p('Study at 4pm for 2h')).toMatchObject({ title: 'Study', time: '16:00', duration: 120 });
    expect(p('Revise from 2 to 4pm')).toMatchObject({ title: 'Revise', time: '14:00', duration: 120 });
  });

  it('leaves times and lengths that don’t exist in the title', () => {
    for (const s of ['Gym at 99', 'Gym 3:75pm', 'Gym 99pm', 'Gym 9959am', 'Gym at 10:75', 'Gym 7:99-8:99', 'Gym 30-40pm', 'Fast for 48 hours', 'Gym for 999999999999 hours', 'Rest for 0 minutes']) {
      expect(p(s)).toEqual({ title: s, spans: [] });
    }
  });

  it('keeps a plan inside its day', () => {
    expect(p('Party at 10pm for 5 hours')).toMatchObject({ title: 'Party', time: '22:00', duration: 119 });
    expect(p('Party at 24')).toMatchObject({ title: 'Party', time: '23:59' });
    expect(p('Party at midnight for 2 hours').duration).toBeUndefined();
  });

  // It runs on every letter typed. Spaces after a number used to take four times as long for twice as many.
  it('doesn’t slow down on a long paste', () => {
    const start = Date.now();
    p(`a 1${' '.repeat(100_000)}b`);
    expect(Date.now() - start).toBeLessThan(1000);
  });

  it('leaves plain number ranges in the title', () => {
    expect(p('Read pages 10-20')).toEqual(expect.objectContaining({ title: 'Read pages 10-20' }));
    expect(p('Read pages 10-20').time).toBeUndefined();
    expect(p('Do 3 to 5 sets').title).toBe('Do 3 to 5 sets');
    expect(p('Do 3 to 5 sets').time).toBeUndefined();
  });

  it('only treats short day names as days after on or next', () => {
    expect(p('Study for SAT')).toMatchObject({ title: 'Study for SAT' });
    expect(p('Study for SAT').date).toBeUndefined();
    expect(p('Get some sun on the beach').date).toBeUndefined();
    expect(p('Gym on sat')).toMatchObject({ title: 'Gym', date: '2026-12-05' });
    expect(p('Gym next mon')).toMatchObject({ title: 'Gym', date: '2026-11-30' });
    expect(p('Gym saturday')).toMatchObject({ title: 'Gym', date: '2026-12-05' });
  });

  it('keeps a part of the day in the title when it starts the title', () => {
    expect(p('Morning pages')).toMatchObject({ title: 'Morning pages' });
    expect(p('Morning pages').time).toBeUndefined();
    expect(p('Run this morning')).toMatchObject({ title: 'Run', time: '09:00' });
  });

  it('highlights what it understood', () => {
    const r = p('Gym tomorrow at 7am');
    expect(r.spans.map(([a, b]) => 'Gym tomorrow at 7am'.slice(a, b))).toEqual(['tomorrow', 'at 7am']);
  });
});
