import type { DailyPoint } from './types.ts';

/**
 * The series as change from the start: each point from `fromDate` on, as its rating minus the
 * rating of the first point at or after `fromDate`. Empty when no point is that late.
 */
export function relative(
  points: readonly Pick<DailyPoint, 'date' | 'rating'>[],
  fromDate: string,
): { date: string; value: number }[] {
  const start = points.findIndex((p) => p.date >= fromDate);
  const base = points[start];
  if (!base) return [];
  return points.slice(start).map((p) => ({ date: p.date, value: p.rating - base.rating }));
}
