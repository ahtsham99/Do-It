/**
 * The web version and the repository: things a stranger could use that no screen shows.
 */
import { describe, expect, it } from '@jest/globals';

// Node built-ins, typed by hand (the app's TypeScript setup has no Node types).
declare const require: (id: string) => any;
declare const __dirname: string;
const { readFileSync } = require('fs') as { readFileSync: (file: string, enc: 'utf8') => string };
const { execFileSync } = require('child_process') as { execFileSync: (cmd: string, args: string[], o: { cwd: string; encoding: 'utf8' }) => string };
const { runInNewContext } = require('vm') as { runInNewContext: (code: string, globals: object) => void };

const ROOT = `${__dirname}/../../..`;
const file = (name: string) => readFileSync(`${ROOT}/${name}`, 'utf8');
const SITE = 'https://doit.example';

interface Answer {
  ok: boolean;
  type: string;
}
/** The offline helper (public/sw.js), with a pretend internet and a pretend store for its copies. */
function offlineHelper(site: Record<string, Answer>) {
  const on: Record<string, (e: object) => void> = {};
  const copies: Record<string, unknown> = {};
  const net = { on: true };
  const pathOf = (r: string | { url: string }) => new URL(typeof r === 'string' ? r : r.url, SITE).pathname;
  const answer = (path: string) => {
    const res = site[path] ?? { ok: false, type: 'text/plain' };
    const full = { path, ok: res.ok, type: 'basic', headers: { get: () => res.type }, clone: () => full };
    return full;
  };
  const cache = {
    addAll: async (paths: string[]) => paths.forEach((p) => (copies[p] = answer(p))),
    put: async (r: string | { url: string }, res: unknown) => void (copies[pathOf(r)] = res),
  };
  runInNewContext(file('public/sw.js'), {
    URL,
    location: { origin: SITE },
    self: { addEventListener: (name: string, fn: (e: object) => void) => (on[name] = fn), skipWaiting: () => {}, clients: { claim: () => {} } },
    caches: { open: async () => cache, match: async (r: string | { url: string }) => copies[pathOf(r)], keys: async () => [], delete: async () => true },
    fetch: async (r: { url: string }) => {
      if (!net.on) throw new Error('offline');
      return answer(pathOf(r));
    },
  });
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return {
    copies,
    net,
    install: async () => {
      let done: Promise<unknown> = Promise.resolve();
      on.install({ waitUntil: (p: Promise<unknown>) => (done = p) });
      await done;
    },
    /** What the browser gets back: for a page you open, or a file a page needs. */
    get: async (path: string, mode: 'navigate' | 'cors' = 'navigate') => {
      let got: Promise<unknown> = Promise.resolve(undefined);
      on.fetch({ request: { url: SITE + path, method: 'GET', mode }, respondWith: (p: Promise<unknown>) => (got = p) });
      const res = (await got) as { path: string } | undefined;
      await settle();
      return res?.path;
    },
  };
}

describe('offline copy of the web version', () => {
  const site = { '/': { ok: true, type: 'text/html' }, '/manifest.json': { ok: true, type: 'application/json' }, '/og-image.jpg': { ok: true, type: 'image/jpeg' }, '/habits': { ok: true, type: 'text/html' }, '/app.js': { ok: true, type: 'text/javascript' }, '/gone.js': { ok: true, type: 'text/html; charset=utf-8' } };

  // A link to a picture on the site used to put that picture in the app's place: offline, you got it instead of the app.
  it('is still the app after opening any other file on the site', async () => {
    const sw = offlineHelper(site);
    await sw.install();
    for (const path of ['/og-image.jpg', '/manifest.json', '/habits']) expect(await sw.get(path)).toBe(path);
    sw.net.on = false;
    for (const path of ['/', '/habits', '/og-image.jpg']) expect(await sw.get(path)).toBe('/');
  });

  it('keeps the files the app loads, but never a page in the place of a script', async () => {
    const sw = offlineHelper(site);
    await sw.install();
    await sw.get('/app.js', 'cors');
    await sw.get('/gone.js', 'cors');
    expect(Object.keys(sw.copies)).toEqual(['/', '/manifest.json', '/app.js']);
  });
});

describe('security header of the web version', () => {
  const vercel = JSON.parse(file('vercel.json')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
  const header = vercel.headers.find((h) => h.source === '/(.*)')!.headers.find((h) => h.key === 'Content-Security-Policy')!.value;

  it('only lets the app’s own files run or be loaded', () => {
    expect(header.split('; ')[0]).toBe("default-src 'self'");
    expect(header).not.toMatch(/script-src|unsafe-eval|https?:|\*/);
    // Both hosts the app can be put on send the same one.
    expect(file('netlify.toml')).toContain(`Content-Security-Policy = "${header}"`);
  });

  it('so the page itself has no scripts written in it', () => {
    const page = file('public/index.html');
    expect(page.match(/<script(?![^>]*\ssrc=)[^>]*>/g)).toBeNull();
    expect(page.match(/\son[a-z]+\s*=/g)).toBeNull();
  });
});

it('no file with passwords or signing keys is in the repository', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
  expect(files.length).toBeGreaterThan(100);
  expect(files.filter((f) => /(^|\/)\.env|\.(p8|p12|pem|key|jks|keystore|mobileprovision|cer)$|(^|\/)(credentials|google-services|service-account[^/]*)\.json$/i.test(f))).toEqual([]);
});
