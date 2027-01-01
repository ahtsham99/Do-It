/** The first welcome slide's navy (its mountain print's ink): whatever lifts off the welcome screen has turned into it. */
export const WELCOME_BG = '#0E183A';

/** The longest the opening logo waits for the welcome screen's first picture. */
const MAX_WAIT_MS = 2500;

let ready = false;
const waiting = new Set<() => void>();

/** The welcome screen's first picture is on screen (or failed to load). */
export function markWelcomeReady() {
  ready = true;
  waiting.forEach((go) => go());
  waiting.clear();
}

/** What lies over the whole app: the opening logo at first, later the page an erase puts over it. */
const covers = new Set<'logo' | 'erase'>(['logo']);
const uncovered = new Set<() => void>();

function lift(cover: 'logo' | 'erase') {
  covers.delete(cover);
  if (covers.size) return;
  uncovered.forEach((go) => go());
  uncovered.clear();
}

/** The opening logo has gone (or didn't play this time). */
export const markIntroDone = () => lift('logo');

/** An erase goes back to the welcome screen under a page of its own (features/data/erase), so that has to draw again. */
export function markEraseBegun() {
  ready = false;
  covers.add('erase');
}
export const markEraseDone = () => lift('erase');

/** Resolves once nothing lies over the app any more, so nothing pops up over the logo. */
export function whenIntroDone() {
  return covers.size ? new Promise<void>((resolve) => void uncovered.add(resolve)) : Promise.resolve();
}

/** Resolves once the welcome screen can be shown whole, so the logo never lifts off a half-drawn page. */
export function whenWelcomeReady() {
  if (ready) return Promise.resolve();
  return new Promise<void>((resolve) => {
    waiting.add(resolve);
    setTimeout(resolve, MAX_WAIT_MS);
  });
}
