import type { DailyPoint, RankEvent } from './types.ts';

/** Position on the ladder: tier, then division. Null when the point has no tier. */
function rank(point: Pick<DailyPoint, 'tierId' | 'divisionId'>): number | null {
  return point.tierId === null ? null : point.tierId * 4 + (point.divisionId ?? 0);
}

/**
 * Rank changes and new highs, in date order. A point is `up` or `down` when its place on the
 * ladder (`tierId * 4 + divisionId`) differs from the previous point's, and `high` when its
 * rating is above every earlier rating. Nothing is emitted for the first point. A point can
 * give both a rank change and a high: the rank change comes first.
 */
export function rankEvents(points: readonly DailyPoint[]): RankEvent[] {
  const events: RankEvent[] = [];
  let highest = points[0]?.rating ?? 0;
  for (let i = 1; i < points.length; i += 1) {
    const point = points[i];
    const previous = points[i - 1];
    if (!point || !previous) continue;
    const now = rank(point);
    const before = rank(previous);
    const at = { date: point.date, tierId: point.tierId, divisionId: point.divisionId };
    if (now !== null && before !== null && now !== before)
      events.push({ ...at, kind: now > before ? 'up' : 'down' });
    if (point.rating > highest) {
      highest = point.rating;
      events.push({ ...at, kind: 'high' });
    }
  }
  return events;
}
