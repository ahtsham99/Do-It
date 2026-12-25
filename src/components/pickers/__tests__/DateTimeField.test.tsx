import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import type { ReactElement } from 'react';

import { applyLanguage, resolveVariant } from '@/lib/i18n';

import { DateTimeField } from '../DateTimeField';

const { renderToStaticMarkup } = jest.requireActual<{ renderToStaticMarkup: (el: ReactElement) => string }>('react-dom/server');
const mockPicker = jest.fn((_props: { mode: string; locale?: string }) => null);
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: (props: { mode: string; locale?: string }) => mockPicker(props),
}));
jest.mock('@/components/ui', () => ({}));

/** The locale iPhone's own picker is given. */
function pickerLocale(field: Partial<Parameters<typeof DateTimeField>[0]>) {
  mockPicker.mockClear();
  renderToStaticMarkup(<DateTimeField mode="time" value="20:00" onChange={() => {}} {...field} />);
  return mockPicker.mock.calls[0][0].locale;
}

// iPhone's picker follows the phone's clock unless its locale names one, so the switch has to reach it that way.
describe('time field on iPhone', () => {
  beforeEach(() => void applyLanguage(resolveVariant('en-GB')));

  it('follows the 24-hour switch', () => {
    expect(pickerLocale({ use24h: false })).toBe('en_GB@hours=h12');
    expect(pickerLocale({ use24h: true })).toBe('en_GB@hours=h23');
  });

  it('keeps the app’s language, with the same digits as the rest of the app', () => {
    applyLanguage(resolveVariant('zh-TW'));
    expect(pickerLocale({ use24h: false })).toBe('zh_TW@hours=h12');
    applyLanguage(resolveVariant('ar'));
    expect(pickerLocale({ use24h: true })).toBe('ar@hours=h23;numbers=latn');
  });

});

// Left to itself it writes months in English (all the app file names), and in the Islamic calendar on a Saudi phone.
describe('date field on iPhone', () => {
  const locale = (language: string) => {
    applyLanguage(resolveVariant(language));
    return pickerLocale({ mode: 'date', value: '2026-12-25' });
  };

  it('is in the app’s language, in the same calendar as the rest of the app', () => {
    expect(locale('en-GB')).toBe('en_GB@calendar=gregorian');
    expect(locale('de')).toBe('de_DE@calendar=gregorian');
    expect(locale('ar')).toBe('ar@calendar=gregorian;numbers=latn');
  });
});
