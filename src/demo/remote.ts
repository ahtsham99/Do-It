/* eslint-disable */
// @ts-nocheck
/* TEST BUILD ONLY, never merged: does what the file Documents/cmd.json says, so a script can direct the recording. */
import { File, Paths } from 'expo-file-system';

import { realTimeout, setNow, setRate, setScale } from './boot';
import { make } from './data';

const scrolls = new Map();
export const registerScroll = (name, fn) => {
  scrolls.set(name, fn);
  return () => {
    if (scrolls.get(name) === fn) scrolls.delete(name);
  };
};

function run(op) {
  const { router } = require('expo-router');
  const { getState, setState } = require('@/store/store');
  switch (op.op) {
    case 'nav':
      return op.to === 'back' ? router.back() : router[op.how ?? 'navigate'](op.to);
    case 'seed': {
      const { schemaVersion, timer, ...rest } = make(op.o ?? {});
      return setState(() => rest);
    }
    case 'set':
      return setState((s) => op.patch);
    case 'settings':
      return setState((s) => ({ settings: { ...s.settings, ...op.patch } }));
    case 'display':
      return setState((s) => ({ settings: { ...s.settings, display: { ...s.settings.display, ...op.patch } } }));
    case 'tick': {
      const { completeTask } = require('@/features/nudges/celebrate');
      const { todayKey } = require('@/lib/dates');
      const t = getState().tasks.find((x) => x.id === op.id);
      return t && completeTask(t, todayKey());
    }
    case 'habit': {
      const { tickHabit } = require('@/features/habits/HabitCard');
      const { todayKey } = require('@/lib/dates');
      const h = getState().habits.find((x) => x.id === op.id);
      return h && tickHabit(h, todayKey(), 'balanced', 1);
    }
    case 'timer':
      return require('@/store/actions/timer').startTimer({ minutes: 25, mode: 'focus', rounds: 4, round: 1, roundMinutes: 25, label: '', ...op.input });
    case 'stopTimer':
      return require('@/store/actions/timer').stopTimer();
    case 'expand':
      return require('@/features/focus/focusMode').setFocusExpanded(op.open !== false);
    case 'dayDone':
      return op.open === false ? require('@/features/today/dayDone').hideDayDone() : require('@/features/today/dayDone').showDayDone();
    case 'scroll':
      return scrolls.get(op.on)?.(op.y, op.ms ?? 900);
    case 'rate':
      return setRate(op.x);
    case 'now':
      return setNow(op.at);
    case 'scale':
      return setScale(op.x);
  }
}

let last = 0;
const file = new File(Paths.document, 'cmd.json');
function poll() {
  try {
    if (file.exists) {
      const j = JSON.parse(file.textSync());
      if (j.seq !== last) {
        last = j.seq;
        for (const op of j.ops)
          try {
            run(op);
          } catch (e) {
            console.warn('[demo]', op.op, String(e));
          }
      }
    }
  } catch {}
  realTimeout(poll, 25);
}
realTimeout(poll, 500);
