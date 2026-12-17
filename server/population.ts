// The population curve of each ranked playlist for the dashboard: every sync that brought a
// distribution, with the player's tier and division as known at that sync (the latest snapshot
// with a rank up to it, since a sync need not list every playlist).

import {
  population,
  type Population,
  type PopulationSync,
} from '../src/core/analytics/population.ts';
import { MAIN_PLAYLIST_IDS } from '../src/core/tracker/constants.ts';
import type { Db } from './db.ts';

type Row = {
  sync_id: number;
  local_date: string;
  tier_id: number;
  division: number;
  players: number;
  snap_tier: number | null;
  snap_division: number | null;
  percentile: number | null;
};

/** The population of 1v1, 2v2 and 3v3, for each that has a distribution, in that order. */
export function populations(db: Db): Population[] {
  const statement = db.prepare(
    `SELECT d.sync_id, sync.local_date, d.tier_id, d.division, d.players,
       s.tier_id AS snap_tier, s.division_id AS snap_division, s.percentile
     FROM distribution d
     JOIN sync ON sync.id = d.sync_id
     LEFT JOIN snapshot s ON s.playlist_id = d.playlist_id AND s.sync_id = (
       SELECT s2.sync_id FROM snapshot s2 JOIN sync x ON x.id = s2.sync_id
       WHERE s2.playlist_id = d.playlist_id AND s2.tier_id IS NOT NULL
         AND (x.received_at < sync.received_at OR (x.received_at = sync.received_at AND x.id <= sync.id))
       ORDER BY x.received_at DESC, x.id DESC LIMIT 1)
     WHERE d.playlist_id = ?
     ORDER BY sync.received_at, sync.id, d.tier_id, d.division`,
  );
  const result: Population[] = [];
  for (const playlistId of MAIN_PLAYLIST_IDS) {
    const syncs: PopulationSync[] = [];
    for (const row of statement.all(playlistId) as Row[]) {
      let sync = syncs.at(-1);
      if (sync?.syncId !== row.sync_id) {
        sync = {
          syncId: row.sync_id,
          localDate: row.local_date,
          rows: [],
          tierId: row.snap_tier,
          divisionId: row.snap_division,
          percentile: row.percentile,
        };
        syncs.push(sync);
      }
      sync.rows.push({ tierId: row.tier_id, division: row.division, players: row.players });
    }
    const view = population(playlistId, syncs);
    if (view) result.push(view);
  }
  return result;
}
