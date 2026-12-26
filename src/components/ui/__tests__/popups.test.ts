/**
 * Guard: React Native's own `animationType="slide"` moves everything inside a
 * Modal. In a see-through one that's also the dark part behind the sheet, which
 * then goes up and down the page with a hard edge. BottomSheet darkens the page
 * where it is.
 */
import { expect, it } from '@jest/globals';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: (id: string) => any;
declare const __dirname: string;
const { readdirSync, readFileSync } = require('fs') as { readdirSync: (dir: string, o: { recursive: true }) => string[]; readFileSync: (file: string, enc: 'utf8') => string };
const { join } = require('path') as { join: (...p: string[]) => string };

const ROOT = join(__dirname, '..', '..', '..');

it('no pop-up slides its dark background along', () => {
  const files = readdirSync(ROOT, { recursive: true }).filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'));
  expect(files.length).toBeGreaterThan(100);
  expect(files.filter((f) => /<Modal\b[^>]*animationType=["'{]+slide/.test(readFileSync(join(ROOT, f), 'utf8')))).toEqual([]);
});
