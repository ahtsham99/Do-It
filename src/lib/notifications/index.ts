import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';

import { spotlight } from '@/features/spotlight/spotlight';
import { isDone } from '@/features/tasks/logic';
import { t } from '@/lib/i18n';
import { snoozeReminder, toggleReminder } from '@/store/actions/reminders';
import { snoozeTask, toggleTask } from '@/store/actions/tasks';
import { getState, subscribe } from '@/store/store';
import type { AppState } from '@/store/types';

import { planNotifications, type NotificationTarget } from './plan';

/** The loud alert sound (assets/sounds, listed in the expo-notifications plugin in app.json). */
const SOUND = 'doit_alarm.wav';
/** Notifications with Done / Snooze buttons. */
const TODO = 'todo';
const SNOOZE_MIN = 10;

/** Native platforms can deliver real local notifications. */
export const supportsLocalNotifications = true;

let configured = false;

let handled = '';

/**
 * Sets up how notifications show and listens for taps. Safe to call on every
 * mount: the handler and channel are set once, and each call returns a
 * cleanup for its own tap listener (the navigator remounts on a language
 * change, and taps must keep working after that).
 */
export function configureNotifications() {
  if (!configured) setUp();
  configured = true;
  setCategory();
  const open = (res: Notifications.NotificationResponse | null) => {
    if (!res) return;
    // The same tap can reach us twice (launch response + listener): act once.
    const key = `${res.notification.request.identifier}:${res.notification.date}`;
    if (key === handled) return;
    handled = key;
    const data = res.notification.request.content.data ?? {};
    const action = res.actionIdentifier;
    if (action === 'done' || action === 'snooze') {
      whenLoaded(() => act(action, data.target as NotificationTarget | undefined));
      return;
    }
    const target = data.target as NotificationTarget | undefined;
    if (target) return show(target);
    const url = data.url;
    if (typeof url === 'string') router.push(url as never);
  };
  const sub = Notifications.addNotificationResponseReceivedListener(open);
  // A tap that launched the app from closed can arrive before the listener
  // exists, so pick it up once the navigator has mounted.
  const launch = setTimeout(() => {
    try {
      open(Notifications.getLastNotificationResponse());
      Notifications.clearLastNotificationResponse();
    } catch (e) {
      console.warn('[notifications] launch response', e);
    }
  }, 0);
  return () => {
    clearTimeout(launch);
    sub.remove();
  };
}

/**
 * A tap on a plan or reminder notification: go to its tab (and day), scroll to
 * it and light it up for a few seconds, so it's the first thing you see.
 */
function show(target: NotificationTarget) {
  try {
    if (router.canDismiss()) router.dismissAll();
  } catch {
    // Nothing open over the tabs.
  }
  router.navigate((target.kind === 'task' ? '/' : '/reminders') as never);
  whenLoaded(() => spotlight(target));
}

/** Run once saved data has loaded (a button can launch the app from closed). */
function whenLoaded(fn: () => void) {
  if (getState().hydrated) return fn();
  const off = subscribe(() => {
    if (!getState().hydrated) return;
    off();
    fn();
  });
}

/** Done / Snooze from a notification button. Never un-ticks something already done. */
function act(action: 'done' | 'snooze', target: NotificationTarget | undefined) {
  if (!target) return;
  const s = getState();
  if (target.kind === 'task') {
    const task = s.tasks.find((x) => x.id === target.id && !x.deletedAt);
    if (!task) return;
    if (action === 'snooze') snoozeTask(task.id, SNOOZE_MIN);
    else if (!isDone(task, target.day)) toggleTask(task, target.day);
  } else {
    const item = s.reminders.find((x) => x.id === target.id && !x.deletedAt);
    if (!item) return;
    if (action === 'snooze') snoozeReminder(item.id, SNOOZE_MIN);
    else if (!item.done) toggleReminder(item);
  }
}

/** Is the thing a notification is about still waiting to be done? */
function stillOpen(s: AppState, target: NotificationTarget) {
  if (target.kind === 'task') {
    const task = s.tasks.find((x) => x.id === target.id);
    return !!task && !task.deletedAt && !isDone(task, target.day);
  }
  const item = s.reminders.find((x) => x.id === target.id);
  return !!item && !item.deletedAt && !item.done;
}

/** Once something is ticked, clear its pile of pings off the lock screen. */
async function clearFinished(s: AppState) {
  const shown = await Notifications.getPresentedNotificationsAsync();
  for (const n of shown) {
    const target = n.request.content.data?.target as NotificationTarget | undefined;
    if (target && !stillOpen(s, target)) await Notifications.dismissNotificationAsync(n.request.identifier);
  }
}

function setUp() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('nudges', {
      name: 'Nudges & reminders',
      // eslint-disable-next-line import/namespace -- re-exported enum the resolver can't follow
      importance: Notifications.AndroidImportance.HIGH,
    }).catch(() => {});
    Notifications.setNotificationChannelAsync('relentless', {
      name: 'Relentless reminders',
      // eslint-disable-next-line import/namespace -- re-exported enum the resolver can't follow
      importance: Notifications.AndroidImportance.MAX,
      sound: SOUND,
      vibrationPattern: [0, 400, 200, 400, 200, 400],
    }).catch(() => {});
  }
}

/** The Done / Snooze buttons (set on every mount, so the labels follow a language change). */
function setCategory() {
  Notifications.setNotificationCategoryAsync(TODO, [
    // Opens the app for a moment so the tick is saved for sure.
    { identifier: 'done', buttonTitle: t('✓ Done'), options: { opensAppToForeground: true } },
    { identifier: 'snooze', buttonTitle: t('Snooze {n} min', { n: SNOOZE_MIN }), options: { opensAppToForeground: false } },
  ]).catch((e) => console.warn('[notifications] category', e));
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

let lastScheduled = '';

/** Replace every scheduled notification with the current plan. Skips the work when nothing changed. */
export async function rescheduleAll(state: AppState) {
  const perm = state.settings.notificationsEnabled ? await Notifications.getPermissionsAsync() : null;
  const plan = perm?.granted ? planNotifications(state) : [];
  if (perm?.granted) await clearFinished(state).catch((e) => console.warn('[notifications] clear', e));
  const key = JSON.stringify(plan.map((n) => [n.id, n.date.getTime(), n.title, n.body, n.url, n.urgent]));
  if (key === lastScheduled) return;
  lastScheduled = '';
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: {
        title: n.title,
        body: n.body,
        data: { url: n.url, target: n.target },
        sound: n.target ? SOUND : true,
        categoryIdentifier: n.target ? TODO : undefined,
        interruptionLevel: n.urgent ? 'timeSensitive' : 'active',
        // Each item's pings stack together on the lock screen.
        threadIdentifier: n.target ? `${n.target.kind}-${n.target.id}` : undefined,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: n.date,
        channelId: Platform.OS === 'android' ? (n.urgent ? 'relentless' : 'nudges') : undefined,
      },
    });
  }
  lastScheduled = key;
}
