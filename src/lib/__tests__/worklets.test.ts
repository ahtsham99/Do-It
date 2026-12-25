/**
 * Guard: a worklet (the code inside useAnimatedStyle, useAnimatedProps,
 * useDerivedValue, useAnimatedReaction and friends) must not create and call
 * its own functions, such as `.map((x) => …)` callbacks. On iOS release
 * builds that throws "Tried to synchronously call a Remote Function" on the
 * UI thread and the app crashes. It crashed every fresh install of build 26
 * on the welcome screen. Web and Jest run worklets as plain JS, so only this
 * check catches it: build any arrays on the JS side and pass them in.
 */
import { expect, test } from '@jest/globals';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: (id: string) => any;
declare const __dirname: string;
const { transformFileSync } = require('@babel/core') as { transformFileSync: (file: string, opts: object) => { code?: string } | null };
const { readdirSync, readFileSync, statSync } = require('fs') as {
  readdirSync: (dir: string) => string[];
  readFileSync: (file: string, enc: 'utf8') => string;
  statSync: (path: string) => { isDirectory: () => boolean };
};
const { join, relative } = require('path') as { join: (...p: string[]) => string; relative: (from: string, to: string) => string };

const ROOT = join(__dirname, '..', '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name: string) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

const files = sources(ROOT).filter((f) => /react-native-(reanimated|worklets)|'worklet'/.test(readFileSync(f, 'utf8')));

test('finds the files with worklets', () => {
  expect(files.length).toBeGreaterThan(5);
});

test.each(files.map((f) => [relative(ROOT, f), f]))('%s: no functions made inside a worklet', (_name: string, file: string) => {
  const out = transformFileSync(file, {
    presets: ['babel-preset-expo'],
    babelrc: false,
    configFile: false,
    caller: { name: 'metro', platform: 'ios', isDev: false, bundler: 'metro' },
  });
  const worklets = [...(out?.code ?? '').matchAll(/_init_data=\{code:"\(function (\w+)\(((?:[^"\\]|\\.)*)"/g)];
  const bad = worklets.filter(([, , body]) => /\bfunction\b|=>/.test(body)).map(([, name, body]) => `${name}: ${body.slice(0, 160)}`);
  expect(bad).toEqual([]);
});
