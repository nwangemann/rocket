import type { DailyPoint } from './types.ts';

/** Builds points from [date, rating] pairs, for tests. */
export function series(pairs: readonly (readonly [string, number])[]): DailyPoint[] {
  return pairs.map(([date, rating]) => ({
    date,
    rating,
    tierId: null,
    divisionId: null,
    matches: null,
    percentile: null,
    source: 'tracker',
  }));
}

/** Playlist 13 of the `history.json` fixture: a worked example small enough to check by hand. */
export const WORKED: DailyPoint[] = [
  ['2026-01-05', 1000, 15, 0],
  ['2026-01-06', 1009, 15, 0],
  ['2026-01-08', 991, 14, 3],
  ['2026-01-12', 1000, 15, 0],
  ['2026-01-14', 1018, 15, 1],
  ['2026-01-20', 1010, 15, 1],
].map(([date, rating, tierId, divisionId]) => ({
  date: date as string,
  rating: rating as number,
  tierId: tierId as number,
  divisionId: divisionId as number,
  matches: null,
  percentile: null,
  source: 'tracker' as const,
}));
