// Optional panels: shown unless switched off in the footer, and the choice is stored.

/** The `localStorage` key that holds the ids of the optional panels switched off, comma-separated. */
export const EXTRAS_OFF_KEY = 'rocket.extras.off';
/** The stored value that switches every optional panel off, whatever panels there are. */
export const ALL_OFF = 'all';

export const EXTRAS = [
  'boss',
  'character',
  'quests',
  'experience',
  'card',
  'market',
  'splits',
  'rivalry',
  'pace',
  'report',
  'year',
  'lights',
] as const;
export type Extra = (typeof EXTRAS)[number];

export const EXTRA_LABELS: Record<Extra, string> = {
  boss: 'Boss fights',
  character: 'Character sheet',
  quests: 'Weekly quests',
  experience: 'Experience',
  card: 'Player card',
  market: 'Market readings',
  splits: 'Splits',
  rivalry: 'Rivalry',
  pace: 'Pace and projection',
  report: 'Season report card',
  year: 'Year in review',
  lights: 'Mood lights',
};

/** The panels shown for a stored value: all but those it lists, in the fixed order. */
export function extrasStored(value: string | null): Extra[] {
  const off = (value ?? '').split(',');
  if (off.includes(ALL_OFF)) return [];
  return EXTRAS.filter((extra) => !off.includes(extra));
}

/** The value to store for the panels shown; null when none is switched off. */
export function extrasValue(on: readonly Extra[]): string | null {
  const off = EXTRAS.filter((extra) => !on.includes(extra));
  return off.length > 0 ? off.join(',') : null;
}

/** The list with one panel switched on or off, in the fixed order. */
export function withExtra(on: readonly Extra[], extra: Extra, shown: boolean): Extra[] {
  return EXTRAS.filter((id) => (id === extra ? shown : on.includes(id)));
}

const listeners = new Set<() => void>();
let current: readonly Extra[] | null = null;

/** The panels shown. The same array until a switch changes, so it can be a store snapshot. */
export function readExtras(): readonly Extra[] {
  if (current) return current;
  try {
    current = extrasStored(localStorage.getItem(EXTRAS_OFF_KEY));
  } catch {
    current = [...EXTRAS];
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
    const value = extrasValue(current);
    if (value === null) localStorage.removeItem(EXTRAS_OFF_KEY);
    else localStorage.setItem(EXTRAS_OFF_KEY, value);
  } catch {
    // Storage refused: the choice holds for this page session only.
  }
  for (const listener of listeners) listener();
}
