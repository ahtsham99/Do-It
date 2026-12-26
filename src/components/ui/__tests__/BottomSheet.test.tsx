import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, useEffect, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { createRoot, type TestInstance } from 'test-renderer';

import { BottomSheet, SheetScroll } from '../BottomSheet';

jest.mock('expo-router', () => ({ router: {} }));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 59, bottom: 34, left: 0, right: 0 }) }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Done = (result: { finished: boolean }) => void;
/** The animation waits here until the test moves it on, so what happens in between can be looked at. A new one stops the one before. */
let running: { value: Animated.Value; to: number; done?: Done } | null = null;
const wait = ((value: Animated.Value, { toValue }: { toValue: number }) => ({
  start: (done?: Done) => {
    const before = running;
    running = { value, to: toValue, done };
    before?.done?.({ finished: false });
  },
})) as unknown as typeof Animated.timing;

/**
 * A finger that lands on `target`, moves down to each of `stops` (points from where it landed) and lets go.
 * Goes by React Native's rules on iPhone: the innermost view that wants the finger as it lands gets it, and if
 * none does, the Modal takes it. From then on only the views around the one that has it are asked.
 */
function drag(target: TestInstance, stops: number[]) {
  const around = (n: TestInstance | null): TestInstance[] => (n ? [n, ...around(n.parent)] : []);
  const at = { touchActive: true, startPageX: 200, startPageY: 300, currentPageX: 200, currentPageY: 300, previousPageX: 200, previousPageY: 300, startTimeStamp: 1, currentTimeStamp: 1, previousTimeStamp: 1 };
  const event = { nativeEvent: { touches: [at] }, touchHistory: { touchBank: [at], numberActiveTouches: 1, indexOfSingleActiveTouch: 0, mostRecentTimeStamp: 1 } };
  const call = (n: TestInstance, name: string) => n.props[name]?.(event);
  const ask = (path: TestInstance[], name: string) => [...path].reverse().find((n) => call(n, `${name}Capture`) === true) ?? path.find((n) => call(n, name) === true);

  let has = ask(around(target), 'onStartShouldSetResponder') ?? around(target).find((n) => n.type === 'Modal')!;
  for (const stop of stops) {
    Object.assign(at, { previousPageY: at.currentPageY, currentPageY: 300 + stop, previousTimeStamp: at.currentTimeStamp, currentTimeStamp: at.currentTimeStamp + 100 });
    event.touchHistory.mostRecentTimeStamp = at.currentTimeStamp;
    const wants = ask(around(has.parent), 'onMoveShouldSetResponder');
    if (wants) {
      call(wants, 'onResponderGrant');
      if (call(has, 'onResponderTerminationRequest') === false) call(wants, 'onResponderReject');
      else {
        call(has, 'onResponderTerminate');
        has = wants;
      }
    }
    call(has, 'onResponderMove');
  }
  call(has, 'onResponderRelease');
}

function open(props: Partial<Parameters<typeof BottomSheet>[0]> = {}) {
  const root = createRoot();
  const onClose = jest.fn();
  const draw = (visible: boolean, children: ReactNode = <Text>Groceries</Text>) =>
    act(async () => root.render(<BottomSheet visible={visible} onClose={onClose} background="#fff" {...props}>{children}</BottomSheet>));
  const find = (is: (p: Record<string, any>) => boolean) => root.container.queryAll((n) => is(n.props))[0];
  const style = (is: (p: Record<string, any>) => boolean) => StyleSheet.flatten(find(is)?.props.style) as ViewStyle;
  return {
    onClose,
    draw,
    /** iPhone has laid the sheet out: 400 points tall. */
    layout: () => act(async () => find((p) => !!p.onLayout).props.onLayout({ nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 400 } } })),
    /** Part of the way in: 0 = below the screen, 1 = in place. */
    at: (share: number) => act(async () => running!.value.setValue(share)),
    finish: () =>
      act(async () => {
        const { value, to, done } = running!;
        running = null;
        value.setValue(to);
        done?.({ finished: true });
      }),
    tapOutside: () => act(async () => find((p) => p.accessibilityLabel === 'Close').props.onClick()),
    dark: () => style((p) => (StyleSheet.flatten(p.style) as ViewStyle)?.opacity !== undefined),
    sheet: () => style((p) => !!p.onLayout),
    text: () => JSON.stringify(root.container.queryAll((n) => n.type === 'Text').map((n) => n.children.join(''))),
    drag: (is: (p: Record<string, any>) => boolean, stops: number[]) => act(async () => drag(find(is), stops)),
    going: () => running?.to,
    scroll: (y: number) => act(async () => find((p) => !!p.onScroll).props.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } })),
  };
}

beforeEach(() => {
  running = null;
  jest.spyOn(Animated, 'spring').mockImplementation(wait as unknown as typeof Animated.spring);
  jest.spyOn(Animated, 'timing').mockImplementation(wait);
  jest.spyOn(Animated.Value.prototype, 'stopAnimation').mockImplementation(function (this: Animated.Value, answer) {
    const before = running;
    running = null;
    before?.done?.({ finished: false });
    answer?.((this as unknown as { __getValue: () => number }).__getValue());
  });
});

const lowered = (s: ViewStyle) => (s.transform as { translateY?: number }[]).find((x) => x.translateY !== undefined)?.translateY;

describe('a pop-up from the bottom', () => {
  it('goes dark where it is, exactly as far as the sheet has come up', async () => {
    const s = open();
    await s.draw(true);
    expect(s.dark().opacity).toBe(0);
    await s.layout();
    for (const share of [0, 0.25, 0.5, 1]) {
      await s.at(share);
      expect(s.dark()).toMatchObject({ position: 'absolute', top: 0, bottom: 0, opacity: share });
      expect(s.dark().transform).toBeUndefined();
      expect(lowered(s.sheet())).toBe((1 - share) * 400);
    }
  });

  it('slides off before it takes itself down', async () => {
    const onClosed = jest.fn();
    const s = open({ onClosed });
    await s.draw(true);
    await s.layout();
    await s.finish();
    await s.tapOutside();
    expect(s.onClose).toHaveBeenCalledTimes(1);
    await s.draw(false);
    await s.at(0.5);
    expect(s.text()).toBe('["Groceries"]');
    expect(s.dark().opacity).toBe(0.5);
    await s.finish();
    expect(s.text()).toBe('[]');
    await act(async () => new Promise((go) => setTimeout(go, 80)));
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('stays as it was on the way out, and starts afresh the next time', async () => {
    const mounted = jest.fn();
    const Row = ({ name }: { name: string }) => {
      useEffect(() => void mounted(), []);
      return <Text>{name}</Text>;
    };
    const s = open();
    await s.draw(true, <Row name="Groceries" />);
    await s.layout();
    await s.finish();
    // Picking it changes the page behind, and what the sheet would show, in the same breath.
    await s.draw(false, <Row name="Groceries, picked" />);
    expect(s.text()).toBe('["Groceries"]');
    await s.finish();
    await s.draw(true, <Row name="Groceries, picked" />);
    expect(s.text()).toBe('["Groceries, picked"]');
    expect(mounted).toHaveBeenCalledTimes(2);
  });

  it('comes back when the page wants it open after all', async () => {
    const s = open();
    await s.draw(true);
    await s.layout();
    await s.finish();
    await s.draw(false);
    await s.at(0.4);
    await s.draw(true);
    await s.finish();
    expect(s.dark().opacity).toBe(1);
    expect(lowered(s.sheet())).toBe(0);
    expect(s.text()).toBe('["Groceries"]');
  });

  it('follows a finger from any plain part of it, and closes when it is pulled far enough', async () => {
    const s = open();
    await s.draw(true);
    await s.layout();
    await s.finish();
    // (The first 20 points are for telling a drag from a tap.)
    await s.drag((p) => p.children === 'Groceries', [20, 60, 80]);
    expect(lowered(s.sheet())).toBeCloseTo(60);
    expect(s.dark().opacity).toBeCloseTo(1 - 60 / 400);
    expect(s.going()).toBe(1);
    await s.finish();
    expect(s.onClose).not.toHaveBeenCalled();
    await s.drag((p) => p.children === 'Groceries', [20, 120, 220]);
    expect(lowered(s.sheet())).toBeCloseTo(200);
    expect(s.going()).toBe(0);
    expect(s.onClose).toHaveBeenCalledTimes(1);
  });

  it('moves with a pull on its list at the top, and leaves the finger to the list further down', async () => {
    const s = open();
    const list = (
      <SheetScroll testID="list">
        <Text>Milk</Text>
      </SheetScroll>
    );
    await s.draw(true, list);
    await s.layout();
    await s.finish();
    await s.scroll(30);
    await s.drag((p) => p.children === 'Milk', [20, 120, 220]);
    expect(lowered(s.sheet())).toBe(0);
    expect(s.onClose).not.toHaveBeenCalled();
    await s.scroll(0);
    await s.drag((p) => p.children === 'Milk', [20, 120, 220]);
    expect(s.onClose).toHaveBeenCalledTimes(1);
  });

  it('never moves with a pull on a form', async () => {
    const s = open();
    await s.draw(
      true,
      <SheetScroll pull={false}>
        <Text>Notes</Text>
      </SheetScroll>,
    );
    await s.layout();
    await s.finish();
    await s.drag((p) => p.children === 'Notes', [20, 120, 220]);
    expect(lowered(s.sheet())).toBe(0);
    expect(s.onClose).not.toHaveBeenCalled();
  });

  it('still slides all the way in when the wheel on it is turned meanwhile', async () => {
    const s = open();
    // iPhone's own wheel holds on to its finger.
    await s.draw(true, <View testID="wheel" onStartShouldSetResponder={() => true} onResponderTerminationRequest={() => false} />);
    await s.layout();
    await s.at(0.5);
    await s.drag((p) => p.testID === 'wheel', [20, 120, 220]);
    expect(s.going()).toBe(1);
    expect(s.onClose).not.toHaveBeenCalled();
  });
});
