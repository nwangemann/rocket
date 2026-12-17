// Pace and projection: how fast the rating has moved lately, and where the player's own past
// four-week stretches would put it four weeks on.

import { addDays, daysBetween } from './dates.ts';
import type { RatingPoint } from './types.ts';

export const PACE_DAYS = 30;
export const HORIZON_DAYS = 28;
/** Past stretches needed before a range is stated. */
export const FAN_MIN = 10;

const at = (points: readonly RatingPoint[], date: string) =>
  points.findLast((point) => point.date <= date) ?? null;

/** Rating change per week over the last `PACE_DAYS` days; null when the series began later. */
export function pacePerWeek(points: readonly RatingPoint[]): number | null {
  const last = points.at(-1);
  if (!last) return null;
  const base = at(points, addDays(last.date, -PACE_DAYS));
  return base ? ((last.rating - base.rating) / PACE_DAYS) * 7 : null;
}

export type Fan = { low: number; middle: number; high: number; samples: number };

function quantile(sorted: readonly number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const below = Math.floor(position);
  const low = sorted[below] ?? 0;
  const high = sorted[Math.min(sorted.length - 1, below + 1)] ?? low;
  return low + (high - low) * (position - below);
}

/**
 * The change over every past stretch of `HORIZON_DAYS` days that starts on a point and ends within
 * the series: its lower quartile, median and upper quartile. Null with fewer than `FAN_MIN`.
 */
export function fan(points: readonly RatingPoint[]): Fan | null {
  const last = points.at(-1);
  if (!last) return null;
  const changes: number[] = [];
  for (const point of points) {
    const end = addDays(point.date, HORIZON_DAYS);
    if (end > last.date) break;
    const then = at(points, end);
    if (then) changes.push(then.rating - point.rating);
  }
  if (changes.length < FAN_MIN) return null;
  const sorted = changes.toSorted((a, b) => a - b);
  return {
    low: quantile(sorted, 0.25),
    middle: quantile(sorted, 0.5),
    high: quantile(sorted, 0.75),
    samples: sorted.length,
  };
}

/** Whole weeks to a target at a pace; null when the pace does not lead there. */
export function weeksTo(current: number, target: number, perWeek: number | null): number | null {
  if (perWeek === null || perWeek <= 0 || target <= current) return null;
  return Math.ceil((target - current) / perWeek);
}

/** The series' highest rating and its first day. */
export function peakOf(points: readonly RatingPoint[]): { rating: number; date: string } | null {
  let peak: RatingPoint | null = null;
  for (const point of points) if (!peak || point.rating > peak.rating) peak = point;
  return peak ? { rating: peak.rating, date: peak.date } : null;
}

/** Calendar days the series covers. */
export const spanDays = (points: readonly RatingPoint[]): number => {
  const first = points[0];
  const last = points.at(-1);
  return first && last ? daysBetween(first.date, last.date) : 0;
};
