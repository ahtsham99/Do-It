/** Opens the full-screen "Day done" moment (see DayDoneHost). */
let open = false;
const listeners = new Set<() => void>();

export function showDayDone() {
  open = true;
  listeners.forEach((l) => l());
}

export function hideDayDone() {
  open = false;
  listeners.forEach((l) => l());
}

export const dayDoneOpen = () => open;

export function subscribeDayDone(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
