// Keyboard shortcuts of the dashboard: one place that says which key does what.

import type { ChartMode } from './chartData.ts';

export type ShortcutAction =
  | { type: 'playlist'; id: number }
  | { type: 'mode'; mode: ChartMode }
  | { type: 'compare' }
  | { type: 'help' };

type KeyLike = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Where the key went: a field that takes text keeps its keys. */
  target: { tagName?: string; isContentEditable?: boolean; type?: string } | null;
};

const TEXT_FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

const BY_KEY: Readonly<Record<string, ShortcutAction>> = {
  '1': { type: 'playlist', id: 10 },
  '2': { type: 'playlist', id: 11 },
  '3': { type: 'playlist', id: 13 },
  l: { type: 'mode', mode: 'line' },
  w: { type: 'mode', mode: 'week' },
  m: { type: 'mode', mode: 'month' },
  c: { type: 'compare' },
  '?': { type: 'help' },
};

/** The action a key press asks for, or null when the key is not a shortcut or is meant for a field. */
export function shortcutFor(event: KeyLike): ShortcutAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.target?.isContentEditable) return null;
  const tag = event.target?.tagName?.toUpperCase() ?? '';
  // A checkbox or radio is an input too, but it takes no text: its keys are free.
  const toggle = event.target?.type === 'checkbox' || event.target?.type === 'radio';
  if (TEXT_FIELDS.has(tag) && !toggle) return null;
  return BY_KEY[event.key.toLowerCase()] ?? null;
}

/** What the sheet lists: the keys and what they do. */
export const SHORTCUT_LIST: readonly { keys: readonly string[]; text: string }[] = [
  { keys: ['1', '2', '3'], text: 'Show 1v1, 2v2 or 3v3' },
  { keys: ['L', 'W', 'M'], text: 'Chart as a line, weekly candles or monthly candles' },
  { keys: ['C'], text: 'Compare 1v1, 2v2 and 3v3' },
  { keys: ['?'], text: 'Show this list' },
  { keys: ['Esc'], text: 'Close this list or the day panel' },
];

/** What `shortcutFor` needs from a browser key event. */
export function keyOf(event: KeyboardEvent): KeyLike {
  return {
    key: event.key,
    ctrlKey: event.ctrlKey,
    metaKey: event.metaKey,
    altKey: event.altKey,
    target: event.target as KeyLike['target'],
  };
}
