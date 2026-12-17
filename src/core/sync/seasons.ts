/**
 * Which past seasons to ask Tracker for. Tracker answers some past seasons with an error every
 * time, so a season that failed is asked for again only after `SEASON_RETRY_DAYS`
 * (docs/adr/0004-unserved-seasons.md).
 */
export const SEASON_RETRY_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

/** One failed request for a past season, at the time the sync was received (ISO 8601). */
export type SeasonFailure = { season: number; at: string };

/** The season numbers in a sync's `failed` list (`season 38`). */
export function failedSeasons(failed: readonly string[]): number[] {
  const seasons: number[] = [];
  for (const name of failed) {
    const match = /^season (\d+)$/.exec(name);
    if (match) seasons.push(Number(match[1]));
  }
  return seasons;
}

/**
 * Every season from 1 to `currentSeason - 1` that is not stored and did not fail in the last
 * `SEASON_RETRY_DAYS` days.
 */
export function seasonsToAsk(
  currentSeason: number,
  stored: ReadonlySet<number>,
  failures: readonly SeasonFailure[],
  now: Date,
): number[] {
  const lastFailure = new Map<number, number>();
  for (const { season, at } of failures) {
    const time = new Date(at).getTime();
    if (time > (lastFailure.get(season) ?? -Infinity)) lastFailure.set(season, time);
  }
  const asked: number[] = [];
  for (let n = 1; n < currentSeason; n += 1) {
    if (stored.has(n)) continue;
    const last = lastFailure.get(n);
    if (last !== undefined && now.getTime() - last < SEASON_RETRY_DAYS * DAY_MS) continue;
    asked.push(n);
  }
  return asked;
}
