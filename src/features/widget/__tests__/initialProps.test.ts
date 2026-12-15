import { expect, jest, test } from '@jest/globals';

/**
 * iOS saves each widget's starting props in UserDefaults, which can't hold
 * null: a null there throws while the app is starting and crashes it (build 15).
 */
const created: { name: string; initial: unknown }[] = [];

jest.mock('expo-widgets', () => ({
  createWidget: (name: string, _layout: unknown, initial: unknown) => {
    created.push({ name, initial });
    return {};
  },
}));

function nulls(v: unknown, path = 'props'): string[] {
  if (v === null) return [path];
  if (Array.isArray(v)) return v.flatMap((x, i) => nulls(x, `${path}[${i}]`));
  if (typeof v === 'object' && v) return Object.entries(v).flatMap(([k, x]) => nulls(x, `${path}.${k}`));
  return [];
}

test('no widget starts with a null in its props', () => {
  for (const m of ['AddPlanWidget', 'CountdownWidget', 'FocusWidget', 'HabitsWidget', 'NotesWidget', 'RemindersWidget', 'StreakWidget', 'TodayWidget']) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    jest.isolateModules(() => require(`../${m}`));
  }
  expect(created.map((c) => c.name).sort()).toHaveLength(8);
  for (const c of created) expect({ name: c.name, nulls: nulls(c.initial) }).toEqual({ name: c.name, nulls: [] });
});
