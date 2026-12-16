import type { RatingPoint } from './types.ts';
import { assertWindow } from './window.ts';

/** Mean of the last n ratings; null for the first n - 1 points. */
export function sma(points: readonly RatingPoint[], n: number): (number | null)[] {
  assertWindow(n);
  return points.map((_, i) => {
    if (i < n - 1) return null;
    let sum = 0;
    for (let j = i - n + 1; j <= i; j++) sum += points[j]?.rating ?? 0;
    return sum / n;
  });
}
