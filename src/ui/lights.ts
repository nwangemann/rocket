// The mood of the background lights, an optional extra: they lean blue after a week that ended up
// and orange after one that ended down.

import { periodDelta } from '../core/analytics/periodDelta.ts';
import type { RatingPoint } from '../core/analytics/types.ts';

export const MOOD_DAYS = 7;
export type Mood = 'up' | 'down';

/** The mood of a series: its change over the 7 days up to its latest point. Null when level. */
export function moodOf(points: readonly RatingPoint[]): Mood | null {
  const last = points.at(-1);
  const delta = last ? periodDelta(points, MOOD_DAYS, last.date)?.delta : 0;
  return delta ? (delta > 0 ? 'up' : 'down') : null;
}

/** Marks the page (`data-mood` tints the lights in CSS); null clears the mark. */
export function applyMood(mood: Mood | null): void {
  if (mood) document.documentElement.dataset.mood = mood;
  else delete document.documentElement.dataset.mood;
}
