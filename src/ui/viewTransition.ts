// The View Transitions API for a change of playlist: the old picture stays on screen until the
// new one is ready, then the two cross-fade. Where the API is missing, or the person asks for
// less motion, the change is instant.

type TransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => unknown;
};

/** Whether a change should cross-fade: the browser has the API and motion is allowed. */
export function canTransition(
  doc: TransitionDocument = document,
  reducedMotion: boolean = window.matchMedia('(prefers-reduced-motion: reduce)').matches,
): boolean {
  return typeof doc.startViewTransition === 'function' && !reducedMotion;
}

/** Resolves when `promise` does, or after `ms` at the latest, so a slow answer never holds the page. */
export function settleWithin(promise: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    void promise.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Runs `update` inside a view transition. `ready` is called with a function that finishes the
 * wait: call it once the new content is on the page.
 */
export function transition(
  update: () => void,
  ready: (finish: () => void) => void,
  maxWait = 1500,
  doc: TransitionDocument = document,
): void {
  doc.startViewTransition?.(() => {
    const done = new Promise<void>((resolve) => ready(resolve));
    update();
    return settleWithin(done, maxWait);
  });
}
