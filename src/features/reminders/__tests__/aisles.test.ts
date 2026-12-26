import { describe, expect, it } from '@jest/globals';

import { guessAisle } from '../aisles';

describe('guessAisle', () => {
  it('sorts common items', () => {
    const cases: [string, string][] = [
      ['Bananas', 'produce'],
      ['Spinach', 'produce'],
      ['Sourdough', 'bakery'],
      ['Greek yoghurt', 'dairy'],
      ['Milk', 'dairy'],
      ['Eggs', 'dairy'],
      ['Chicken thighs', 'meat'],
      ['Washing-up liquid', 'household'],
      ['Peanut butter', 'pantry'],
      ['Ice cream', 'frozen'],
      ['Toothpaste', 'personal'],
      ['Orange juice', 'drinks'],
      ['Leche', 'dairy'],
      ['Brot', 'bakery'],
      ['Eis', 'frozen'],
      ['Pommes de terre', 'produce'],
      ['牛奶', 'dairy'],
      ['水果', 'produce'],
      ['우유', 'dairy'],
      ['दूध', 'dairy'],
      ['خبز', 'bakery'],
      ['Teaspoons', 'other'],
      ['Birthday card', 'other'],
    ];
    for (const [item, aisle] of cases) expect([item, guessAisle(item)]).toEqual([item, aisle]);
  });

  // The list asks about every item on every redraw, and a whole page can be pasted in as one.
  it('goes by the start of a very long name', () => {
    const start = Date.now();
    for (let i = 0; i < 200; i++) expect(guessAisle(`Milk ${i}${' and more'.repeat(20_000)}`)).toBe('dairy');
    expect(Date.now() - start).toBeLessThan(1000);
  });
});
