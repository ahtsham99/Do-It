import * as Linking from 'expo-linking';
import { useEffect } from 'react';

import { completeTimer, startTimer } from '@/store/actions/timer';
import { getState } from '@/store/store';

import { setFocusExpanded } from './focusMode';

let launchSeen = false;

/** Starts a session, unless one is going. */
function start(minutes: number) {
  const { status, endsAt, round = 1, rounds = 1 } = getState().timer;
  // It ran out while the app was away: save it, so this is the next one.
  if (status === 'running' && endsAt && endsAt <= Date.now() && round >= rounds) completeTimer();
  if (getState().timer.status === 'idle') startTimer({ minutes });
}

/**
 * A link into the app, and what it means for the timer:
 * - "doit:///focus?widgetStart=25" (a length on the Focus widget) starts a session.
 * - "doit:///focus?start=25" (Start timer on the app's icon) does too, and shows it full screen, like Start in the app.
 * - Any other page puts the full-screen timer away, or the page would open behind it.
 */
function open(url: string) {
  if (!/\/focus(?:[?#]|$)/.test(url)) return setFocusExpanded(false);
  const [, by, minutes] = /[?&](widgetStart|start)=(\d{1,3})(?:[&#]|$)/.exec(url) ?? [];
  if (!by) return;
  start(Math.min(600, Math.max(1, Number(minutes))));
  if (by === 'start') setFocusExpanded(true);
  // Once is enough: the app gets the same link again if it restarts itself (switching to Arabic).
  Linking.clearInitialURL();
}

/** Listens for links from the widgets and the app's icon. */
export function FocusLinks() {
  useEffect(() => {
    // The link that opened the app, only once: this is mounted again when the language changes.
    const launch = launchSeen ? null : Linking.getLinkingURL();
    launchSeen = true;
    if (launch) open(launch);
    const sub = Linking.addEventListener('url', ({ url }) => open(url));
    return () => sub.remove();
  }, []);
  return null;
}
