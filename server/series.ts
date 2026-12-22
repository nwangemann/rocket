import type { DailyPoint } from '../src/core/analytics/types.ts';
import { seasonStarts, type RankAt } from '../src/core/analytics/seasonStarts.ts';
import type { SeasonMarker, SeriesResponse } from '../src/core/api/types.ts';
import { MAIN_PLAYLIST_IDS } from '../src/core/tracker/constants.ts';
import type { Db } from './db.ts';
import { withResults } from './results.ts';

type HistoryRow = {
  date: string;
  rating: number;
  tier_id: number | null;
  division_id: number | null;
};

type SnapshotRow = HistoryRow & { matches_played: number | null; percentile: number | null };

/**
 * The daily series: Tracker's own history points, with the last sync of
 * each local date laid over them. Rows with a null rating are left out; nothing is interpolated.
 */
export function dailySeries(db: Db, playlistId: number): DailyPoint[] {
  const byDate = new Map<string, DailyPoint>();

  const history = db
    .prepare(
      `SELECT date, rating, tier_id, division_id FROM history_point
       WHERE playlist_id = ? ORDER BY date`,
    )
    .all(playlistId) as HistoryRow[];
  for (const row of history)
    byDate.set(row.date, {
      date: row.date,
      rating: row.rating,
      tierId: row.tier_id,
      divisionId: row.division_id,
      matches: null,
      percentile: null,
      source: 'tracker',
    });

  // The last sync of each local date that carries this playlist; a null rating drops the point.
  const snapshots = db
    .prepare(
      `SELECT * FROM (
         SELECT sync.local_date AS date, snapshot.rating, snapshot.tier_id, snapshot.division_id,
                snapshot.matches_played, snapshot.percentile, row_number() OVER (
                  PARTITION BY sync.local_date ORDER BY sync.received_at DESC, sync.id DESC
                ) AS age
         FROM snapshot JOIN sync ON sync.id = snapshot.sync_id
         WHERE snapshot.playlist_id = ?
       ) WHERE age = 1 ORDER BY date`,
    )
    .all(playlistId) as unknown as (Omit<SnapshotRow, 'rating'> & { rating: number | null })[];
  for (const row of snapshots) {
    if (row.rating === null) continue;
    byDate.set(row.date, {
      date: row.date,
      rating: row.rating,
      tierId: row.tier_id,
      divisionId: row.division_id,
      matches: row.matches_played,
      percentile: row.percentile,
      source: 'sync',
    });
  }

  return [...byDate.values()].toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/**
 * The day each season began: read from the history against the season results, or the first
 * local date a sync reported the season when that is earlier. Ascending by season.
 */
export function seasonMarkers(db: Db): SeasonMarker[] {
  const seen = db
    .prepare(
      `SELECT season, min(local_date) AS date FROM sync
       WHERE season IS NOT NULL GROUP BY season ORDER BY season`,
    )
    .all() as unknown as SeasonMarker[];
  const current = seen.at(-1)?.season ?? Infinity;
  const results = db
    .prepare(
      `SELECT season, playlist_id AS playlistId, rating, tier_id AS tierId,
              division_id AS divisionId
       FROM season_result WHERE playlist_id >= 0 AND season < ?`,
    )
    .all(current === Infinity ? Number.MAX_SAFE_INTEGER : current) as unknown as (RankAt & {
    season: number;
  })[];
  const history = db
    .prepare(
      `SELECT playlist_id AS playlistId, date, rating, tier_id AS tierId,
              division_id AS divisionId FROM history_point`,
    )
    .all() as unknown as (RankAt & { date: string })[];
  return seasonStarts(results, history, seen);
}

/** The series of the three main playlists, then of every other one with data, by id. */
export function allSeries(db: Db): SeriesResponse[] {
  const stored = db
    .prepare('SELECT playlist_id FROM snapshot UNION SELECT playlist_id FROM history_point')
    .all() as { playlist_id: number }[];
  const others = stored
    .map((row) => row.playlist_id)
    .filter((id) => !MAIN_PLAYLIST_IDS.includes(id))
    .toSorted((a, b) => a - b);
  const markers = seasonMarkers(db);
  return withResults(
    db,
    [...MAIN_PLAYLIST_IDS, ...others].map((playlistId) => ({
      playlistId,
      points: dailySeries(db, playlistId),
      seasonMarkers: markers,
    })),
  );
}
