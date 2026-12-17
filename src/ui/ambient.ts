// The moving background lights: on by default, and a stored choice turns them off.

/** The `localStorage` key that holds `off` when the background lights are stopped. */
export const AMBIENT_KEY = 'rocket.ambient';

export function ambientStored(value: string | null): boolean {
  return value !== 'off';
}

export function readAmbient(): boolean {
  try {
    return ambientStored(localStorage.getItem(AMBIENT_KEY));
  } catch {
    return true;
  }
}

/** Marks the page (`data-ambient="off"` stops the animation in CSS) and stores the choice. */
export function applyAmbient(on: boolean, store = true) {
  if (on) delete document.documentElement.dataset.ambient;
  else document.documentElement.dataset.ambient = 'off';
  if (!store) return;
  try {
    if (on) localStorage.removeItem(AMBIENT_KEY);
    else localStorage.setItem(AMBIENT_KEY, 'off');
  } catch {
    // Storage refused: the choice holds for this page session only.
  }
}
