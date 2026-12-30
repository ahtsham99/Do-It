import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { Text } from 'react-native';
import { createRoot } from 'test-renderer';

import { pauseTimer, startTimer } from '@/store/actions/timer';
import { getState, setState } from '@/store/store';
import { DEFAULT_TIMER } from '@/store/types';

import { FocusLinks } from '../FocusLinks';
import { setFocusExpanded, useFocusExpanded } from '../focusMode';

/** The link the app has been given, which the phone keeps until it's cleared, and who is listening for the next one. */
const mockPhone: { link: string | null; tell: ((e: { url: string }) => void) | null } = { link: null, tell: null };
jest.mock('expo-linking', () => ({
  getLinkingURL: () => mockPhone.link,
  clearInitialURL: () => void (mockPhone.link = null),
  addEventListener: (_: string, tell: (e: { url: string }) => void) => {
    mockPhone.tell = tell;
    return { remove: () => void (mockPhone.tell = null) };
  },
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const MIN = 60_000;
const Size = () => <Text>{useFocusExpanded() ? 'full screen' : 'on its tab'}</Text>;

let root: ReturnType<typeof createRoot>;
const mount = async () => {
  root = createRoot();
  await act(async () =>
    root.render(
      <>
        <FocusLinks />
        <Size />
      </>,
    ),
  );
};
/** A widget or a shortcut opens this link while the app is running. */
const open = (url: string) =>
  act(async () => {
    mockPhone.link = url;
    mockPhone.tell!({ url });
  });
const timer = () => getState().timer;
/** Where the timer shows. */
const place = () => root.container.queryAll((n) => n.type === 'Text')[0].children.join('');

afterEach(() => act(async () => root.unmount()));

// First: this is the only time in the file that the app starts.
describe('opened by Start timer while the app was closed', () => {
  it('starts it once, also when the app is drawn again in another language', async () => {
    mockPhone.link = 'doit:///focus?start=25&quick=1';
    await mount();
    expect(timer()).toMatchObject({ status: 'running', durationSec: 25 * 60, mode: 'focus' });
    expect(place()).toBe('full screen');
    // Not kept for when the app restarts itself (switching to Arabic).
    expect(mockPhone.link).toBeNull();

    setState(() => ({ timer: DEFAULT_TIMER }));
    mockPhone.link = 'doit:///focus?start=25&quick=1';
    await act(async () => root.unmount());
    await mount();
    expect(timer().status).toBe('idle');
  });
});

describe('a link while the app is running', () => {
  beforeEach(async () => {
    setState(() => ({ timer: DEFAULT_TIMER, sessions: [] }));
    setFocusExpanded(false);
    await mount();
  });

  it('starts a session of that length, full screen from the icon and on the Focus tab from the widget', async () => {
    await open('doit:///focus?widgetStart=15');
    expect(timer()).toMatchObject({ status: 'running', durationSec: 15 * 60 });
    expect(place()).toBe('on its tab');

    setState(() => ({ timer: DEFAULT_TIMER }));
    await open('doit:///focus?start=50&quick=1');
    expect(timer()).toMatchObject({ status: 'running', durationSec: 50 * 60 });
    expect(place()).toBe('full screen');
    expect(mockPhone.link).toBeNull();
  });

  it('leaves a session that is going alone, and shows it', async () => {
    startTimer({ minutes: 45, label: 'Read' });
    pauseTimer();
    const before = timer();
    await open('doit:///focus?start=25&quick=1');
    expect(timer()).toBe(before);
    expect(place()).toBe('full screen');
  });

  it('saves a session that ran out while the app was away, and starts the next', async () => {
    startTimer({ minutes: 45, label: 'Read' });
    setState((s) => ({ timer: { ...s.timer, endsAt: Date.now() - MIN } }));
    await open('doit:///focus?start=25&quick=1');
    expect(getState().sessions).toMatchObject([{ label: 'Read', minutes: 45, completed: true }]);
    expect(timer()).toMatchObject({ status: 'running', durationSec: 25 * 60, label: '' });
  });

  it('keeps going with rounds that are not finished', async () => {
    startTimer({ minutes: 25, rounds: 4, round: 1 });
    setState((s) => ({ timer: { ...s.timer, endsAt: Date.now() - MIN } }));
    await open('doit:///focus?start=25&quick=1');
    expect(timer()).toMatchObject({ status: 'running', rounds: 4, round: 1 });
  });

  it('puts the full-screen timer away for any other page, or it would hide it', async () => {
    startTimer({ minutes: 25 });
    await act(async () => setFocusExpanded(true));
    await open('doit:///focus');
    expect(place()).toBe('full screen');
    await open('doit:///note?quick=1');
    expect(place()).toBe('on its tab');
    expect(timer().status).toBe('running');
    // The page still has to be opened from this link.
    expect(mockPhone.link).toBe('doit:///note?quick=1');
  });

  it('ignores a length that makes no sense', async () => {
    await open('doit:///focus?start=abc&quick=1');
    await open('doit:///focus?start=99999');
    expect(timer().status).toBe('idle');
    await open('doit:///focus?start=0');
    expect(timer().durationSec).toBe(60);
  });
});
