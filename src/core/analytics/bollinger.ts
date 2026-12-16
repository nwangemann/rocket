import type { BollingerBand, RatingPoint } from './types.ts';
import { assertWindow } from './window.ts';

/** SMA plus and minus k population standard deviations; null for the first n - 1 points. */
export function bollinger(points: readonly RatingPoint[], n = 20, k = 2): (BollingerBand | null)[] {
  assertWindow(n);
  return points.map((_, i) => {
    if (i < n - 1) return null;
    const window = points.slice(i - n + 1, i + 1).map((p) => p.rating);
    const mean = window.reduce((sum, r) => sum + r, 0) / n;
    const variance = window.reduce((sum, r) => sum + (r - mean) ** 2, 0) / n;
    const spread = k * Math.sqrt(variance);
    return { mean, upper: mean + spread, lower: mean - spread };
  });
}
