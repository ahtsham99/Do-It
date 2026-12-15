import { useEffect, useRef } from 'react';

/**
 * Hold-a-tab shortcuts: the tab bar asks a tab to show one of its views
 * (a Goals folder, Notes, Stopwatch...). A tab that hasn't been opened yet
 * picks the request up when it first shows.
 */
type Listener = (value: string) => void;

const listeners = new Map<string, Set<Listener>>();
const pending = new Map<string, string>();

export function sendQuick(channel: string, value: string) {
  const set = listeners.get(channel);
  if (set?.size) set.forEach((fn) => fn(value));
  else pending.set(channel, value);
}

/** Runs `fn` when the tab bar (or another screen) asks this channel to show something. */
export function useQuick(channel: string, fn: Listener) {
  const latest = useRef(fn);
  useEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    const call: Listener = (v) => latest.current(v);
    let set = listeners.get(channel);
    if (!set) listeners.set(channel, (set = new Set()));
    set.add(call);
    const waiting = pending.get(channel);
    if (waiting !== undefined) {
      pending.delete(channel);
      call(waiting);
    }
    return () => {
      set.delete(call);
    };
  }, [channel]);
}
