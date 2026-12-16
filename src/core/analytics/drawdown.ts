import { daysBetween } from './dates.ts';
import type { Drawdown, DrawdownPoint, RatingPoint } from './types.ts';

/** Per point: highest rating so far and the distance below it. Plus a summary. */
export function drawdown(points: readonly RatingPoint[]): Drawdown {
  const rows: DrawdownPoint[] = [];
  let peak = -Infinity;
  for (const point of points) {
    peak = Math.max(peak, point.rating);
    rows.push({ date: point.date, rating: point.rating, peak, dd: point.rating - peak });
  }
  const last = rows.at(-1);
  if (!last) return { points: rows, summary: null };

  let worst = rows[0] as DrawdownPoint;
  for (const row of rows) if (row.dd < worst.dd) worst = row;
  const peakRating = last.peak;
  const peakRow = rows.find((row) => row.rating === peakRating) as DrawdownPoint;
  return {
    points: rows,
    summary: {
      maxDrawdown: worst.dd,
      maxDrawdownDate: worst.date,
      current: last.dd,
      peakRating,
      peakDate: peakRow.date,
      daysSincePeak: daysBetween(peakRow.date, last.date),
    },
  };
}
