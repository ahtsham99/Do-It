import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { act } from 'react';
import { createRoot } from 'test-renderer';

import { EraseEverything } from '../EraseEverything';

type Message = { title: string; actions: { label: string; onPress: () => void }[] };
/** The messages that came up, and the toasts. */
const mockMessages: Message[] = [];
const mockToasts: string[] = [];
let mockErase: () => Promise<boolean> = async () => true;
jest.mock('@/features/data/erase', () => ({ eraseEverything: () => mockErase() }));
jest.mock('@/lib/backup', () => ({ saveBackup: async () => {} }));
jest.mock('@/lib/cloudBackup', () => ({ cloudSupported: true }));
jest.mock('@/components/ui/Screen', () => ({ ScreenScroll: jest.requireActual<typeof import('react')>('react').createContext(null) }));
jest.mock('@/components/ui', () => {
  const { Text, View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    Text,
    Press: View,
    ListRow: (p: object) => <View testID="row" {...p} />,
    SlideToConfirm: (p: object) => <View testID="slider" {...p} />,
    showDialog: (m: Message) => void mockMessages.push(m),
    showToast: (words: string) => void mockToasts.push(words),
  };
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: ReturnType<typeof createRoot>;
const find = (is: (p: Record<string, any>) => boolean) => root.container.queryAll((n) => is(n.props))[0];
const row = () => find((p) => p.testID === 'row');
const slider = () => find((p) => p.testID === 'slider');
const tapRow = () => act(async () => row().props.onPress?.());
const answer = (label: string) => act(async () => mockMessages.at(-1)!.actions.find((a) => a.label === label)!.onPress());
const cancel = () => act(async () => find((p) => p.accessibilityRole === 'button').props.onPress());

beforeEach(async () => {
  mockMessages.length = 0;
  mockToasts.length = 0;
  mockErase = async () => true;
  root = createRoot();
  await act(async () => root.render(<EraseEverything />));
});
afterEach(() => act(async () => root.unmount()));

describe('Erase everything in Settings', () => {
  it('asks first, and brings the slider only once that is answered', async () => {
    expect(slider()).toBeUndefined();
    await tapRow();
    expect(mockMessages.map((m) => m.title)).toEqual(['Erase everything?']);
    expect(slider()).toBeUndefined();
    await answer('Back up first');
    expect(slider()).toBeUndefined();
    await answer('Erase all data');
    expect(slider()).toBeDefined();
  });

  it('never asks the same again while the slider is there', async () => {
    await tapRow();
    await answer('Erase all data');
    await tapRow();
    await tapRow();
    expect(mockMessages).toHaveLength(1);
    expect(slider()).toBeDefined();
  });

  it('starts over after Cancel', async () => {
    await tapRow();
    await answer('Erase all data');
    await cancel();
    expect(slider()).toBeUndefined();
    await tapRow();
    expect(mockMessages).toHaveLength(2);
  });

  it('says so if nothing could be erased, and closes the slider', async () => {
    mockErase = async () => false;
    await tapRow();
    await answer('Erase all data');
    await act(async () => slider().props.onConfirm());
    expect(mockToasts).toEqual(['Couldn’t erase everything. Try again.']);
    expect(slider()).toBeUndefined();
  });
});
