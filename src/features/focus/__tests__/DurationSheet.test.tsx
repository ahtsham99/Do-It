import { expect, it, jest } from '@jest/globals';
import { act, type ReactNode } from 'react';
import { createRoot } from 'test-renderer';

import { DurationSheet } from '../DurationSheet';

const mockWheel = jest.fn((_props: { value: Date }) => null);
const mockSheet = jest.fn((props: { onShow: () => void; children: ReactNode }) => props.children);
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: (props: { value: Date }) => mockWheel(props) }));
jest.mock('@/components/ui', () => ({ BottomSheet: (props: { onShow: () => void; children: ReactNode }) => mockSheet(props), Button: () => null, Text: () => null }));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// iPhone's countdown wheel forgets the date it's given as it's made, and starts on 1 min.
it('gives the length wheel its date again once it’s on the screen', async () => {
  const wheel = () => mockWheel.mock.lastCall![0].value;
  await act(async () => createRoot().render(<DurationSheet visible minutes={95} onClose={() => {}} onSet={() => {}} />));
  const first = wheel();
  expect([first.getHours(), first.getMinutes()]).toEqual([1, 35]);

  await act(async () => mockSheet.mock.lastCall![0].onShow());
  const again = wheel();
  expect([again.getHours(), again.getMinutes()]).toEqual([1, 35]);
  // Only a date that's different is passed on to iPhone.
  expect(again.getTime()).not.toBe(first.getTime());
});
