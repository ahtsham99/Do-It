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

/** Resolves once the welcome screen can be shown whole, so the logo never lifts off a half-drawn page. */
export function whenWelcomeReady() {
  if (ready) return Promise.resolve();
  return new Promise<void>((resolve) => {
    waiting.add(resolve);
    setTimeout(resolve, MAX_WAIT_MS);
  });
}
