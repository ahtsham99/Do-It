import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { Animated, I18nManager, StyleSheet, type ViewStyle } from 'react-native';
import { createRoot } from 'test-renderer';

import { drag } from '@/testing/finger';

import { SlideToConfirm } from '../SlideToConfirm';

const mockSetOptions = jest.fn();
const mockNavigation = { setOptions: mockSetOptions };
jest.mock('expo-router', () => ({ useNavigation: () => mockNavigation, useIsFocused: () => true }));
jest.mock('react-native-reanimated', () => ({ __esModule: true, default: { View: jest.requireActual<typeof import('react-native')>('react-native').View } }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Animations arrive at once. */
const now = ((value: Animated.Value, { toValue }: { toValue: number }) => ({
  start: (done?: (r: { finished: boolean }) => void) => {
    value.setValue(toValue);
    done?.({ finished: true });
  },
})) as unknown as typeof Animated.timing;

let root: ReturnType<typeof createRoot>;
const leave = () => act(async () => root.unmount());

/** The track is 300 wide with a 60 wide end for the thumb, so there are 240 to go and 204 of them confirm. */
async function show() {
  root = createRoot();
  const onConfirm = jest.fn();
  await act(async () => root.render(<SlideToConfirm label="Slide to erase everything" onConfirm={onConfirm} />));
  const all = (is: (p: Record<string, any>) => boolean) => root.container.queryAll((n) => is(n.props));
  const track = () => all((p) => p.accessibilityLabel === 'Slide to erase everything')[0];
  const grip = () => all((p) => !!p.onResponderMove)[0];
  await act(async () => track().props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 300, height: 60 } } }));
  return {
    onConfirm,
    track,
    grip,
    slide: (...stops: Parameters<typeof drag>[1]) => act(async () => drag(grip(), stops)),
    at: () => (StyleSheet.flatten(grip().props.style) as ViewStyle & { transform: { translateX: number }[] }).transform[0].translateX,
  };
}

beforeEach(() => {
  mockSetOptions.mockClear();
  jest.spyOn(Animated, 'timing').mockImplementation(now);
  jest.spyOn(Animated, 'spring').mockImplementation(now as unknown as typeof Animated.spring);
});
afterEach(async () => {
  await leave();
  jest.restoreAllMocks();
});

describe('a slide to confirm', () => {
  it('confirms once, when the thumb is let go near the end', async () => {
    const s = await show();
    await s.slide([40, 0], [150, 4], [215, 9]);
    expect(s.onConfirm).toHaveBeenCalledTimes(1);
    expect(s.at()).toBe(240);
    await s.slide([40, 0], [230, 0]);
    expect(s.onConfirm).toHaveBeenCalledTimes(1);
  });

  it('goes back to the start when it is let go early, or brought back first', async () => {
    const s = await show();
    await s.slide([40, 0], [190, 0]);
    await s.slide([40, 0], [239, 0], [90, 0]);
    await s.slide([-80, 0]);
    expect(s.onConfirm).not.toHaveBeenCalled();
    expect(s.at()).toBe(0);
  });

  it('follows the finger, and stays inside the track', async () => {
    const s = await show();
    const seen: number[] = [];
    const set = jest.spyOn(Animated.Value.prototype, 'setValue').mockImplementation(function (v: number) {
      seen.push(v);
    });
    await s.slide([40, 0], [120, 0], [400, 0], [-30, 0]);
    set.mockRestore();
    expect(seen.filter((v) => v > 1)).toEqual([40, 120, 240]);
  });

  // Swiping right is how iPhone goes back, from anywhere on a page. That must never erase anything.
  it('does nothing for a swipe that starts on the track', async () => {
    const s = await show();
    await act(async () => drag(s.track(), [[60, 0], [200, 0], [300, 0]]));
    expect(s.onConfirm).not.toHaveBeenCalled();
    expect(s.at()).toBe(0);
  });

  it('slides the other way in Arabic and Urdu', async () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const s = await show();
    await s.slide([40, 0], [230, 0]);
    expect(s.onConfirm).not.toHaveBeenCalled();
    await s.slide([-40, 0], [-230, 0]);
    expect(s.onConfirm).toHaveBeenCalledTimes(1);
    expect(s.at()).toBe(-240);
    // And the arrows on the thumb point that way too.
    const turned = (n: { props: Record<string, any> }) => (StyleSheet.flatten(n.props.style) as ViewStyle | undefined)?.transform;
    expect(root.container.queryAll((n) => n.type === 'Text' && JSON.stringify(turned(n)) === '[{"scaleX":-1}]')).toHaveLength(2);
    rtl.restore();
  });

  it('can be confirmed with a screen reader, without the slide', async () => {
    const s = await show();
    expect(s.track().props.accessibilityActions).toEqual([{ name: 'activate' }]);
    await act(async () => s.track().props.onAccessibilityAction({ nativeEvent: { actionName: 'activate' } }));
    expect(s.onConfirm).toHaveBeenCalledTimes(1);
  });
});

// From iOS 26 on, a sideways drag anywhere on a page swipes the page back and takes the finger away from the slider.
describe('the page under a slide to confirm', () => {
  it('only swipes back from the edge while the slider is there, from before a finger lands', async () => {
    const s = await show();
    expect(mockSetOptions.mock.calls).toEqual([[{ fullScreenGestureEnabled: false }]]);
    await s.slide([40, 0], [90, 0]);
    expect(mockSetOptions).toHaveBeenCalledTimes(1);
    await leave();
    expect(mockSetOptions.mock.calls[1]).toEqual([{ fullScreenGestureEnabled: undefined }]);
  });

  it('never lets go of the finger', async () => {
    const s = await show();
    expect(s.grip().props.onStartShouldSetResponder({ nativeEvent: { touches: [{}] }, touchHistory: { touchBank: [], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 0 } })).toBe(true);
    expect(s.grip().props.onResponderTerminationRequest({ nativeEvent: {}, touchHistory: { touchBank: [], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 0 } })).toBe(false);
  });
});
