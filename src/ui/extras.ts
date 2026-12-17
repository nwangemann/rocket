// Optional panels: off until switched on in the footer, and the choice is stored.

/** The `localStorage` key that holds the ids of the optional panels switched on, comma-separated. */
export const EXTRAS_KEY = 'rocket.extras';

export const EXTRAS = ['boss', 'character', 'quests', 'experience', 'card'] as const;
export type Extra = (typeof EXTRAS)[number];

export const EXTRA_LABELS: Record<Extra, string> = {
  boss: 'Boss fights',
  character: 'Character sheet',
  quests: 'Weekly quests',
  experience: 'Experience',
  card: 'Player card',
};

/** The panels a stored value switches on, in the fixed order; anything unknown is ignored. */
export function extrasStored(value: string | null): Extra[] {
  const ids = (value ?? '').split(',');
  return EXTRAS.filter((extra) => ids.includes(extra));
}

/** The list with one panel switched on or off, in the fixed order. */
export function withExtra(on: readonly Extra[], extra: Extra, shown: boolean): Extra[] {
  return EXTRAS.filter((id) => (id === extra ? shown : on.includes(id)));
}

const listeners = new Set<() => void>();
let current: readonly Extra[] | null = null;

/** The panels switched on. The same array until a switch changes, so it can be a store snapshot. */
export function readExtras(): readonly Extra[] {
  if (current) return current;
  try {
    current = extrasStored(localStorage.getItem(EXTRAS_KEY));
  } catch {
    current = [];
  }
  return current;
}

export function subscribeExtras(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Switches a panel on or off, tells every reader and stores the choice. */
export function setExtra(extra: Extra, shown: boolean): void {
  current = withExtra(readExtras(), extra, shown);
  try {
    if (current.length > 0) localStorage.setItem(EXTRAS_KEY, current.join(','));
    else localStorage.removeItem(EXTRAS_KEY);
  } catch {
    // Storage refused: the choice holds for this page session only.
  }
  for (const listener of listeners) listener();
}
