/* eslint-disable */
// @ts-nocheck
/*
 * TEST BUILD ONLY, never merged: for the App Store pictures and videos.
 * A made-up date and time, and a slow-motion clock, so a recording can be
 * sped up afterwards and every movement stays perfectly smooth.
 */
import { Settings } from 'react-native';

export const arg = (k, d) => {
  try {
    return Settings.get(k) ?? d;
  } catch {
    return d;
  }
};

const Real = global.Date;
const realNow = Real.now.bind(Real);
let v0 = new Real(String(arg('at', '2027-01-11T09:41:00'))).getTime();
let r0 = realNow();
let rate = 1;
let scale = 1;
const vnow = () => Math.round(v0 + (realNow() - r0) * rate);

/** Made-up time less real time, for what iOS itself schedules (widgets, Lock Screen cards). */
export const offset = () => vnow() - realNow();
/** How fast the made-up clock runs (made-up seconds in a real second). */
export const setRate = (x) => {
  v0 = vnow();
  r0 = realNow();
  rate = x;
};
export const setNow = (iso) => {
  v0 = new Real(iso).getTime();
  r0 = realNow();
};
/** Timers take this many times as long. */
export const setScale = (x) => {
  scale = x;
};

class FakeDate extends Real {
  constructor(...a) {
    if (a.length) super(...a);
    else super(vnow());
  }
  static now() {
    return vnow();
  }
}
global.Date = FakeDate;

const st = global.setTimeout;
const ct = global.clearTimeout;
export const realTimeout = st;
const live = new Map();
let seq = 1e9;
global.setTimeout = (fn, ms = 0, ...a) => st(fn, ms * scale, ...a);
global.setInterval = (fn, ms = 0, ...a) => {
  const id = ++seq;
  const loop = () =>
    live.set(
      id,
      st(() => {
        if (!live.has(id)) return;
        fn(...a);
        if (live.has(id)) loop();
      }, ms * scale),
    );
  loop();
  return id;
};
const clear = (id) => {
  if (live.has(id)) {
    ct(live.get(id));
    live.delete(id);
  } else ct(id);
};
global.clearTimeout = clear;
global.clearInterval = clear;
