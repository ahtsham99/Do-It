import { describe, expect, it } from '@jest/globals';

import { pick } from '@/features/nudges/messages';
import { SUGGESTIONS, suggestionsFor } from '@/features/onboarding/suggestions';
import { widgetIcon } from '@/features/widget/widgetIcon';
import type { Persona, Plan, Tone } from '@/store/types';
import { NIGHT_COLORS, colorFor, darkFor, lightFor } from '@/theme/colors';

import { glossyArt, hasGlossy } from '../glossyIcons';
import { own } from '../own';
import { entitlementsFor } from '../premium';

/** Every object in JavaScript answers to the first few. The rest are just unknown. */
const NAMES = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf', 'zzz', ''];

// A colour, an icon, a tone or a category can come from a backup file, a link or a text box. One
// called "constructor" used to be "found" and left the whole app blank.
describe('names that came from outside', () => {
  it('only finds what the table lists', () => {
    const table = { forest: 1 };
    expect(own(table, 'forest')).toBe(1);
    for (const name of [...NAMES, null, undefined, 5, {}, ['forest']]) expect([name, own(table, name)]).toEqual([name, undefined]);
  });

  it('shows the usual look, words and icon for a name it doesn’t know', () => {
    for (const name of NAMES) {
      expect([name, colorFor(name)]).toEqual([name, NIGHT_COLORS.forest]);
      expect([name, lightFor(name, undefined, name as 'paper')]).toEqual([name, lightFor('forest')]);
      expect([name, darkFor(name, undefined, name as 'black')]).toEqual([name, darkFor('forest')]);
      expect([name, suggestionsFor(name as Persona)]).toEqual([name, SUGGESTIONS.other]);
      expect([name, pick('planPrompt', name as Tone, 1)]).toEqual([name, pick('planPrompt', 'balanced', 1)]);
      expect([name, hasGlossy(name), glossyArt(`3d:${name}`)]).toEqual([name, false, null]);
      expect([name, typeof widgetIcon(name).symbol, widgetIcon(`3d:${name}`).art]).toEqual([name, 'string', '']);
    }
  });

  it('unlocks nothing for a plan it doesn’t know', () => {
    for (const name of NAMES) expect([name, entitlementsFor(name as Plan).has('themes')]).toEqual([name, false]);
  });
});
