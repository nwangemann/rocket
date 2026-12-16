import { isoWeekStart, monthStart } from './dates.ts';
import type { Candle, CandleUnit, RatingPoint } from './types.ts';

/**
 * Weekly (ISO, Monday start) or monthly candles. Open = the previous bucket's close, or the
 * bucket's first rating when there is no previous bucket; high and low include the open.
 * Buckets with no points are omitted. Expects points in ascending date order.
 */
export function candles(points: readonly RatingPoint[], unit: CandleUnit): Candle[] {
  const bucketOf = unit === 'week' ? isoWeekStart : monthStart;
  const out: Candle[] = [];
  for (const point of points) {
    const time = bucketOf(point.date);
    const current = out.at(-1);
    if (current?.time === time) {
      current.high = Math.max(current.high, point.rating);
      current.low = Math.min(current.low, point.rating);
      current.close = point.rating;
      current.activeDays += 1;
      continue;
    }
    const open = current ? current.close : point.rating;
    out.push({
      time,
      open,
      high: Math.max(open, point.rating),
      low: Math.min(open, point.rating),
      close: point.rating,
      activeDays: 1,
    });
  }
  return out;
}
