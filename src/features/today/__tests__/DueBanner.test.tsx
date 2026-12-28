import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { Animated, StyleSheet, Text, type ViewStyle } from 'react-native';
import { createRoot } from 'test-renderer';

import { getState, setState } from '@/store/store';
import type { Task } from '@/store/types';
import { drag } from '@/testing/finger';

import { DueBanner } from '../DueBanner';
import { tuck, useWaiting } from '../tucked';

jest.mock('expo-router', () => ({ router: {}, useSegments: () => ['(tabs)'] }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 62, bottom: 34, left: 0, right: 0 }) }));
jest.mock('react-native-reanimated', () => ({
  __esModule: true,
  default: { View: jest.requireActual<typeof import('react-native')>('react-native').View },
  FadeOutUp: { duration: () => undefined },
  useReducedMotion: () => false,
}));
jest.mock('@/features/nudges/celebrate', () => ({ completeTask: () => {} }));
jest.mock('@/features/nudges/later', () => ({ laterTask: () => {} }));
jest.mock('@/components/ui', () => {
  const { Text: Words } = jest.requireActual<typeof import('react-native')>('react-native');
  return { Glyph: () => null, Icon: () => null, Text: Words, Press: jest.requireActual<typeof import('@/components/ui/Pressable')>('@/components/ui/Pressable').Press };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Done = (result: { finished: boolean }) => void;
/** The animation waits here until the test moves it on. */
let running: { value: Animated.Value; to: number; done?: Done } | null = null;
const wait = ((value: Animated.Value, { toValue }: { toValue: number }) => ({
  start: (done?: Done) => {
    running = { value, to: toValue, done };
  },
})) as unknown as typeof Animated.timing;

const DAY = '2026-12-28';
const plan = (title: string, time: string): Task => ({ id: title, createdAt: 0, updatedAt: 0, title, date: DAY, time, reminder: 0, repeat: 'none', completedDates: [] });

/** The number on the bell. */
const Bell = () => <Text testID="bell">{useWaiting()}</Text>;

let root: ReturnType<typeof createRoot>;

async function show(...tasks: Task[]) {
  root = createRoot();
  const find = (is: (p: Record<string, any>) => boolean) => root.container.queryAll((n) => is(n.props))[0];
  const words = () => root.container.queryAll((n) => n.type === 'Text').map((n) => n.children.join(''));
  const card = () => find((p) => !!p.onAccessibilityEscape);
  const laidOut = { nativeEvent: { layout: { x: 0, y: 0, width: 373, height: 150 } } };
  await act(async () => {
    setState(() => ({ tasks }));
    root.render(
      <>
        <DueBanner />
        <Bell />
      </>,
    );
  });
  return {
    /** iPhone has laid it out, so its words can come in. */
    layout: () => act(async () => root.container.queryAll((n) => !!n.props.onLayout).forEach((n) => n.props.onLayout(laidOut))),
    finish: () =>
      act(async () => {
        const { value, to, done } = running!;
        running = null;
        value.setValue(to);
        done?.({ finished: true });
      }),
    /** The plans in it, the one you see first at the front. */
    plans: () => words().flatMap((w) => tasks.map((x) => x.title).filter((name) => w.includes(name))),
    bell: () => Number(find((p) => p.testID === 'bell').children.join('')),
    /** How far up it is. */
    up: () => 0 - ((StyleSheet.flatten(card().props.style) as ViewStyle).transform as { translateY: number }[])[0].translateY,
    drag: (stops: Parameters<typeof drag>[1]) => act(async () => drag(card(), stops)),
    close: () => act(async () => find((p) => p.accessibilityLabel === 'Dismiss').props.onClick()),
    ring: () => act(async () => tuck([])),
  };
}

const inPlace = async (...tasks: Task[]) => {
  const s = await show(...tasks);
  await s.layout();
  await s.finish();
  return s;
};

beforeEach(() => {
  running = null;
  jest.useFakeTimers({ now: new Date(`${DAY}T09:30:00`) });
  jest.spyOn(Animated, 'spring').mockImplementation(wait as unknown as typeof Animated.spring);
  jest.spyOn(Animated, 'timing').mockImplementation(wait);
});
afterEach(async () => {
  await act(async () => {
    root.unmount();
    tuck([]);
    // After a slide, buttons sleep for a moment.
    jest.runOnlyPendingTimers();
  });
  jest.useRealTimers();
});

describe('the Due now alert', () => {
  it('waits out of sight until its words are in', async () => {
    const s = await show(plan('Gym', '09:00'));
    expect([s.plans(), s.up() > 250, running]).toEqual([[], true, null]);
    await s.layout();
    expect([s.plans(), s.up() > 250, running?.to]).toEqual([['Gym'], true, 0]);
  });

  it('slides up, and a bell says how many are waiting until it’s tapped', async () => {
    const s = await inPlace(plan('Gym', '09:00'), plan('Call the bank', '09:15'));
    expect([s.plans(), s.bell()]).toEqual([['Gym', 'Call the bank'], 0]);
    // It stays under the finger. (The first 10 points are for telling a slide from a tap.)
    await s.drag([-10, -30, -70]);
    expect(s.up()).toBe(60);
    expect(-running!.to).toBeGreaterThan(200);
    await s.finish();
    expect([s.plans(), s.bell()]).toEqual([[], 2]);

    await s.ring();
    await s.layout();
    expect([s.plans(), s.bell()]).toEqual([['Gym', 'Call the bank'], 0]);
  });

  it('goes with a quick flick, and comes back after a small push or when it’s let go on the way down', async () => {
    const s = await inPlace(plan('Gym', '09:00'));
    await s.drag([-4, -8, -20]);
    expect(running?.to).toBe(0);
    await s.finish();
    await s.drag([-60, -120, -70]);
    expect(running?.to).toBe(0);
    await s.finish();
    expect([s.up(), s.bell()]).toEqual([0, 0]);
    await s.drag([-20, -55]);
    expect(running?.to).not.toBe(0);
  });

  it('leaves a sideways swipe to the next alert', async () => {
    const s = await inPlace(plan('Gym', '09:00'), plan('Call the bank', '09:15'));
    await s.drag([
      [-40, -3],
      [-160, -12],
    ]);
    expect([s.up(), running]).toEqual([0, null]);
  });

  it('is gone for good with ✕, with no bell', async () => {
    const s = await inPlace(plan('Gym', '09:00'), plan('Call the bank', '09:15'));
    await s.close();
    expect([s.plans(), s.bell()]).toEqual([['Call the bank'], 0]);
    await s.close();
    expect([s.plans(), s.bell()]).toEqual([[], 0]);
    expect(getState().tasks.map((x) => x.alertClosedAt)).toEqual([Date.now(), Date.now()]);
  });

  it('comes back down for something new, which goes first', async () => {
    const s = await inPlace(plan('Gym', '09:00'), plan('Call the bank', '09:45'));
    await s.drag([-60, -120]);
    await s.finish();
    expect([s.plans(), s.bell()]).toEqual([[], 1]);
    await act(async () => jest.advanceTimersByTime(16 * 60_000));
    await s.layout();
    expect([s.plans(), s.bell()]).toEqual([['Call the bank', 'Gym'], 0]);
  });
});
