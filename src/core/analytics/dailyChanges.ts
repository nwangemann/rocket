import { daysBetween } from './dates.ts';
import type { DailyChange, DailyPoint } from './types.ts';

/** For every point after the first: its rating change and the calendar days since the previous point. */
export function dailyChanges(
  points: readonly Pick<DailyPoint, 'date' | 'rating'>[],
): DailyChange[] {
  const out: DailyChange[] = [];
  for (let i = 1; i < points.length; i += 1) {
    const point = points[i];
    const previous = points[i - 1];
    if (point && previous)
      out.push({
        date: point.date,
        change: point.rating - previous.rating,
        gapDays: daysBetween(previous.date, point.date),
      });
  }
  return out;
}
