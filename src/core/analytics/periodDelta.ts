import { addDays } from './dates.ts';
import type { PeriodDelta, RatingPoint } from './types.ts';

/**
 * Change over the last `days` days (or `'all'`: first point to last), as of a date.
 * End = the last point at or before `asOf`. Start = the last point at or before
 * `asOf - days`; with none, the first point stands in and `partial` is true.
 * Null for an empty series, or one that has no point at or before `asOf`.
 */
export function periodDelta<P extends RatingPoint>(
  points: readonly P[],
  days: number | 'all',
  asOf: string,
): PeriodDelta | null {
  const end = lastAtOrBefore(points, asOf);
  const first = points[0];
  if (!end || !first) return null;
  if (days === 'all')
    return { delta: end.rating - first.rating, from: first, to: end, partial: false };
  const start = lastAtOrBefore(points, addDays(asOf, -days));
  const from = start ?? first;
  return { delta: end.rating - from.rating, from, to: end, partial: start === undefined };
}

function lastAtOrBefore<P extends RatingPoint>(points: readonly P[], date: string): P | undefined {
  let found: P | undefined;
  for (const point of points) {
    if (point.date > date) break;
    found = point;
  }
  return found;
}
