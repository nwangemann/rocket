// The View Transitions API for a change of playlist: the old picture and the new one cross-fade.
// Where the API is missing, or the person asks for less motion, the change is instant.

type TransitionDocument = Document & {
  startViewTransition?: (update: () => void) => {
    ready: Promise<unknown>;
    finished: Promise<unknown>;
  };
};

/** Whether a change should cross-fade: the browser has the API and motion is allowed. */
export function canTransition(
  doc: TransitionDocument = document,
  reducedMotion: boolean = window.matchMedia('(prefers-reduced-motion: reduce)').matches,
): boolean {
  return typeof doc.startViewTransition === 'function' && !reducedMotion;
}

/**
 * Runs `update`, which puts the new content on the page at once, inside a view transition.
 * A newer transition skips this one and rejects its promises; the update has still run, so
 * that is not an error.
 */
export function transition(update: () => void, doc: TransitionDocument = document): void {
  const running = doc.startViewTransition?.(update);
  running?.ready.catch(() => {});
  running?.finished.catch(() => {});
}
