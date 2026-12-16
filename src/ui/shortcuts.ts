// Keyboard shortcuts of the dashboard: one place that says which key does what.

export type ShortcutAction = 'compare';

type KeyLike = {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  /** Where the key went: a field that takes text keeps its keys. */
  target: { tagName?: string; isContentEditable?: boolean; type?: string } | null;
};

const TEXT_FIELDS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

/** The action a key press asks for, or null when the key is not a shortcut or is meant for a field. */
export function shortcutFor(event: KeyLike): ShortcutAction | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.target?.isContentEditable) return null;
  const tag = event.target?.tagName?.toUpperCase() ?? '';
  // A checkbox or radio is an input too, but it takes no text: its keys are free.
  const toggle = event.target?.type === 'checkbox' || event.target?.type === 'radio';
  if (TEXT_FIELDS.has(tag) && !toggle) return null;
  switch (event.key.toLowerCase()) {
    case 'c':
      return 'compare';
    default:
      return null;
  }
}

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
