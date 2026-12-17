import type { SeasonMarker } from '../api/types.ts';
import type { DailyMatches, DailyPoint } from './types.ts';

/**
 * For every sync point: the matches played since the previous sync point. Null when either
 * count is missing, the count went down, or a new season was first seen after the previous
 * sync and no later than this one.
 */
export function dailyMatches(
  points: readonly DailyPoint[],
  seasonMarkers: readonly SeasonMarker[],
): DailyMatches[] {
  const synced = points.filter((point) => point.source === 'sync');
  return synced.map((point, i) => {
    const before = synced[i - 1];
    if (!before || before.matches === null || point.matches === null)
      return { date: point.date, matches: null };
    const newSeason = seasonMarkers.some((m) => m.date > before.date && m.date <= point.date);
    const played = point.matches - before.matches;
    return { date: point.date, matches: newSeason || played < 0 ? null : played };
  });
}
