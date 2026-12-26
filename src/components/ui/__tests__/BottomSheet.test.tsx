import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act, useEffect, type ReactNode } from 'react';
import { Animated, StyleSheet, Text, type ViewStyle } from 'react-native';
import { createRoot } from 'test-renderer';

import { BottomSheet } from '../BottomSheet';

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
  };
}

beforeEach(() => {
  running = null;
  jest.spyOn(Animated, 'spring').mockImplementation(wait as unknown as typeof Animated.spring);
  jest.spyOn(Animated, 'timing').mockImplementation(wait);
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
});
