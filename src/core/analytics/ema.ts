import type { RatingPoint } from './types.ts';
import { assertWindow } from './window.ts';

/** Exponential moving average, alpha = 2 / (n + 1), seeded with the first rating. */
export function ema(points: readonly RatingPoint[], n: number): number[] {
  assertWindow(n);
  const alpha = 2 / (n + 1);
  const out: number[] = [];
  for (const point of points) {
    const previous = out.at(-1);
    out.push(previous === undefined ? point.rating : alpha * point.rating + (1 - alpha) * previous);
  }
  return out;
}
