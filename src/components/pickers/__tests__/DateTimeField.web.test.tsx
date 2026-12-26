import { describe, expect, it, jest } from '@jest/globals';
import { act, useState } from 'react';
import { createRoot } from 'test-renderer';

import { DateTimeField } from '../DateTimeField.web';

jest.mock('@/components/ui', () => ({ Text: 'Text' }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A page with one date or time box, and everything the box passed on to it. */
async function page(mode: 'date' | 'time', first: string) {
  const passedOn: string[] = [];
  function Page() {
    const [value, setValue] = useState(first);
    const change = (v: string) => {
      passedOn.push(v);
      setValue(v);
    };
    return <DateTimeField mode={mode} value={value} onChange={change} />;
  }
  const root = createRoot();
  await act(async () => root.render(<Page />));
  const box = () => root.container.queryAll((n) => n.type === 'input')[0].props as { value: string; max?: string; onChange: (e: object) => void; onBlur: () => void };
  return { passedOn, box, type: (v: string) => act(async () => box().onChange({ target: { value: v } })), leave: () => act(async () => box().onBlur()) };
}

// A computer's date box sends the year on every key: 0002, 0020, 0202, 2026. A plan used to be moved to
// the year 2 on the way, and a year of six digits could be saved.
describe('date and time box on the web', () => {
  it('passes on a day once its year is whole, and keeps what’s typed in the box until then', async () => {
    const p = await page('date', '2026-12-26');
    for (const typed of ['0002-12-26', '0020-12-26', '0202-12-26']) {
      await p.type(typed);
      expect([p.box().value, p.passedOn]).toEqual([typed, []]);
    }
    await p.type('2027-12-26');
    expect(p.passedOn).toEqual(['2027-12-26']);
    expect(p.box().max).toBe('9999-12-31');
  });

  it('goes back to the day it had when it’s left half done', async () => {
    const p = await page('date', '2026-12-26');
    await p.type('');
    await p.type('20266-12-26');
    await p.leave();
    expect([p.box().value, p.passedOn]).toEqual(['2026-12-26', []]);
  });

  it('passes on real times only', async () => {
    const p = await page('time', '07:00');
    for (const typed of ['', '24:00', '19:30']) await p.type(typed);
    expect(p.passedOn).toEqual(['19:30']);
  });
});
