import type { DailyPoint } from '../src/core/analytics/types.ts';
import type { Db } from './db.ts';

type HistoryRow = {
  date: string;
  rating: number;
  tier_id: number | null;
  division_id: number | null;
};

type SnapshotRow = HistoryRow & { matches_played: number | null };

/**
 * The daily series of design section 6: Tracker's own history points, with the last sync of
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
      source: 'tracker',
    });

  // The last sync of each local date that carries this playlist; a null rating drops the point.
  const snapshots = db
    .prepare(
      `SELECT sync.local_date AS date, snapshot.rating, snapshot.tier_id, snapshot.division_id,
              snapshot.matches_played
       FROM snapshot JOIN sync ON sync.id = snapshot.sync_id
       WHERE snapshot.playlist_id = ?
         AND sync.id = (
           SELECT max(s2.id) FROM sync s2 JOIN snapshot n2 ON n2.sync_id = s2.id
           WHERE s2.local_date = sync.local_date AND n2.playlist_id = snapshot.playlist_id
         )
       ORDER BY sync.local_date`,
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
      source: 'sync',
    });
  }

  return [...byDate.values()].toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

export type SeasonMarker = { season: number; date: string };

/** The first local date each season number was seen in a sync, ascending by season. */
export function seasonMarkers(db: Db): SeasonMarker[] {
  return db
    .prepare(
      `SELECT season, min(local_date) AS date FROM sync
       WHERE season IS NOT NULL GROUP BY season ORDER BY season`,
    )
    .all() as unknown as SeasonMarker[];
}
