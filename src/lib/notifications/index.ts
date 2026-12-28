import { Asset } from 'expo-asset';
import { File, Paths } from 'expo-file-system';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { AppState as App, Platform } from 'react-native';

import { spotlight } from '@/features/spotlight/spotlight';
import { isClosed, isDone } from '@/features/tasks/logic';
import { t } from '@/lib/i18n';
import { storage } from '@/lib/storage';
import { snoozeReminder, startReminder, toggleReminder } from '@/store/actions/reminders';
import { snoozeTask, startTask, toggleTask } from '@/store/actions/tasks';
import { stampOrNull } from '@/store/safeData';
import { getState, subscribe } from '@/store/store';
import type { AppState } from '@/store/types';

import { about, badgeAt, type Arrival } from './badge';
import { planNotifications, type NotificationTarget, type PlannedNotification } from './plan';

/** The loud alert sound (assets/sounds, listed in the expo-notifications plugin in app.json). */
const SOUND = 'doit_alarm.wav';
/** Notifications with Done / Snooze buttons. */
const TODO = 'todo';
/** Relentless: Done / I'm on it / Snooze. */
const TODO_RELENTLESS = 'todo-relentless';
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
    if (action === 'done' || action === 'snooze' || action === 'started') {
      whenLoaded(() => act(action, data.target as NotificationTarget | undefined));
      return;
    }
    const target = data.target as NotificationTarget | undefined;
    if (target) return show(target);
    if (typeof data.day === 'string') return showDay(data.day);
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

/** "Plan your day for tomorrow": open Today on that day. */
function showDay(day: string) {
  try {
    if (router.canDismiss()) router.dismissAll();
  } catch {
    // Nothing open over the tabs.
  }
  router.navigate('/' as never);
  whenLoaded(() => spotlight({ kind: 'day', day }));
}

const IMAGES = {
  planTomorrow: require('../../../assets/images/plan-tomorrow.png'),
  planToday: require('../../../assets/images/plan-today.png'),
  nudge: require('../../../assets/images/nudge.png'),
} as const;

/**
 * A fresh copy of a bundled picture for one notification. iOS moves the file
 * into its own store when the notification is scheduled, so each one needs its
 * own copy. Returns nothing (and the notification goes without a picture) if
 * anything fails.
 */
async function attachment(name: keyof typeof IMAGES, id: string): Promise<Notifications.NotificationContentAttachmentIos[] | undefined> {
  if (Platform.OS !== 'ios') return undefined;
  try {
    const asset = Asset.fromModule(IMAGES[name]);
    if (!asset.localUri) await asset.downloadAsync();
    if (!asset.localUri) return undefined;
    const copy = new File(Paths.cache, `notif-${id}.png`);
    if (copy.exists) copy.delete();
    await new File(asset.localUri).copy(copy);
    return [{ identifier: name, url: copy.uri, type: 'image/png', typeHint: 'public.png' }];
  } catch (e) {
    console.warn('[notifications] picture', e);
    return undefined;
  }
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
function act(action: 'done' | 'snooze' | 'started', target: NotificationTarget | undefined) {
  if (!target) return;
  const s = getState();
  if (target.kind === 'task') {
    const task = s.tasks.find((x) => x.id === target.id && !x.deletedAt);
    if (!task) return;
    if (action === 'snooze') snoozeTask(task.id, SNOOZE_MIN);
    else if (action === 'started') startTask(task.id);
    else if (!isDone(task, target.day)) toggleTask(task, target.day);
  } else {
    const item = s.reminders.find((x) => x.id === target.id && !x.deletedAt);
    if (!item) return;
    if (action === 'snooze') snoozeReminder(item.id, SNOOZE_MIN);
    else if (action === 'started') startReminder(item.id);
    else if (!item.done) toggleReminder(item);
  }
}

/** Is the thing a notification is about still waiting to be done? */
function stillOpen(s: AppState, target: NotificationTarget) {
  if (target.kind === 'task') {
    const task = s.tasks.find((x) => x.id === target.id);
    return !!task && !task.deletedAt && !isClosed(task, target.day);
  }
  const item = s.reminders.find((x) => x.id === target.id);
  return !!item && !item.deletedAt && !item.done;
}

/** Put off to later: it doesn't wait for you until then. */
function snoozed(s: AppState, target: NotificationTarget) {
  const it = (target.kind === 'task' ? s.tasks : s.reminders).find((x) => x.id === target.id);
  return (it?.snoozedUntil ?? 0) > Date.now();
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
  // Opens the app for a moment so the tick is saved for sure.
  const done = { identifier: 'done', buttonTitle: t('✓ Done'), options: { opensAppToForeground: true } };
  const snooze = { identifier: 'snooze', buttonTitle: t('Snooze {n} min', { n: SNOOZE_MIN }), options: { opensAppToForeground: false } };
  // Stops the follow-ups quietly, without opening the app (like Snooze).
  const started = { identifier: 'started', buttonTitle: t('I’m on it'), options: { opensAppToForeground: false } };
  Notifications.setNotificationCategoryAsync(TODO, [done, snooze]).catch((e) => console.warn('[notifications] category', e));
  Notifications.setNotificationCategoryAsync(TODO_RELENTLESS, [done, started, snooze]).catch((e) => console.warn('[notifications] category', e));
}

export async function requestNotificationPermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}

/**
 * Up to when notifications have been seen: the app was on screen then. Saved,
 * because Snooze on a notification can start the app without opening it.
 */
const SEEN_KEY = 'notificationsSeenAt';
let seenAt: number | null = null;

/** The app is on screen, or was until just now: everything that has come in so far has been seen. */
export function markSeen() {
  seenAt = Date.now();
  storage.write(SEEN_KEY, seenAt, { quiet: true });
}

/** What has come in since the app was last on screen and still waits in Notification Centre. */
async function unread(s: AppState): Promise<Arrival[]> {
  if (App.currentState === 'active') return [];
  seenAt ??= stampOrNull(await storage.read<unknown>(SEEN_KEY, 0)) ?? 0;
  const seen = seenAt;
  const shown = await Notifications.getPresentedNotificationsAsync();
  return shown.flatMap((n) => {
    // Seconds on iPhone, milliseconds on Android.
    const at = Platform.OS === 'ios' ? n.date * 1000 : n.date;
    const target = n.request.content.data?.target as NotificationTarget | undefined;
    return at > seen && (!target || (stillOpen(s, target) && !snoozed(s, target))) ? [{ about: about(n.request.identifier, target), at }] : [];
  });
}

let lastScheduled = '';

/** What a notification says and when: if this matches, the pending one can stay as it is. */
function signature(n: PlannedNotification, category: string | undefined) {
  return JSON.stringify([n.date.getTime(), n.title, n.subtitle, n.body, n.url, n.urgent, n.day, n.color, n.image, n.target, n.badge, category]);
}

async function schedule(n: PlannedNotification, sig: string, category: string | undefined, withPicture = true) {
  await Notifications.scheduleNotificationAsync({
    identifier: n.id,
    content: {
      title: n.title,
      subtitle: n.subtitle,
      body: n.body,
      attachments: withPicture && n.image ? await attachment(n.image, n.id) : undefined,
      color: n.color,
      badge: n.badge,
      data: { url: n.url, target: n.target, day: n.day, sig },
      sound: n.target ? SOUND : true,
      categoryIdentifier: category,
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

/** Most important first, so if the app is closed mid-way the ones that matter are already in. */
const rank = (n: PlannedNotification) => (n.id.startsWith('plan-tomorrow-') || n.id === 'timer' ? 0 : n.id.startsWith('plan-') ? 1 : 2);

/**
 * Bring the pending notifications in line with the current plan. Only what
 * changed is touched: the old way cancelled everything and then added ~60 back
 * one by one, and if the app went to the background part-way (tick something,
 * swipe away) the later ones, like tonight's "plan tomorrow", were missing
 * until the app was opened again.
 */
export async function rescheduleAll(state: AppState) {
  const perm = state.settings.notificationsEnabled ? await Notifications.getPermissionsAsync() : null;
  const waiting = perm?.granted ? await unread(state).catch(() => []) : [];
  // The number on the icon first: this can be the moment the app is left for the Home Screen.
  await Notifications.setBadgeCountAsync(perm?.granted ? badgeAt(state, new Date(), waiting) : 0).catch((e) => console.warn('[notifications] number', e));
  const plan = perm?.granted ? planNotifications(state, new Date(), waiting) : [];
  if (perm?.granted) await clearFinished(state).catch((e) => console.warn('[notifications] clear', e));
  const relentless = state.settings.tone === 'savage';
  const wanted = plan.map((n) => {
    const category = n.target ? (relentless ? TODO_RELENTLESS : TODO) : undefined;
    return { n, category, sig: signature(n, category) };
  });
  const key = wanted.map((w) => `${w.n.id}=${w.sig}`).join('|');
  if (key === lastScheduled) return;
  lastScheduled = '';

  const pending = await Notifications.getAllScheduledNotificationsAsync();
  const have = new Map(pending.map((p) => [p.identifier, p.content.data?.sig]));
  const keep = new Set(wanted.map((w) => w.n.id));
  // Drop what's no longer wanted first, so there's room under iOS's limit of 64.
  for (const p of pending) if (!keep.has(p.identifier)) await Notifications.cancelScheduledNotificationAsync(p.identifier).catch(() => {});

  let failed = false;
  for (const { n, sig, category } of [...wanted].sort((a, b) => rank(a.n) - rank(b.n))) {
    if (have.get(n.id) === sig) continue;
    try {
      await schedule(n, sig, category);
    } catch (e) {
      // A picture that won't attach shouldn't cost the notification itself.
      console.warn('[notifications] schedule', n.id, e);
      try {
        await schedule(n, sig, category, false);
      } catch (e2) {
        console.warn('[notifications] schedule without picture', n.id, e2);
        failed = true;
      }
    }
  }
  // If any failed, try again on the next change or app open.
  if (!failed) lastScheduled = key;
}
