import { generateDemo, type DemoData } from '../src/core/demo/generate.ts';
import { transaction, type Db } from './db.ts';

export const DEMO_SEED = 20262637;
/**
 * Stored in the demo database's `user_version`. Raise it whenever the generator or the seeded
 * tables change, so an existing demo database is seeded again on the next start.
 */
export const DEMO_DATA_VERSION = 6;

const DEMO_TABLES = [
  'distribution',
  'match_result',
  'snapshot',
  'lifetime',
  'history_point',
  'season_result',
  'all_time_peak',
  'sync',
];

/** Writes generated demo rows into every table, in one transaction. */
export function seedDemo(db: Db, data: DemoData = generateDemo(DEMO_SEED)): void {
  const run = (sql: string, ...values: (string | number | null)[]) =>
    db.prepare(sql).run(...values);
  transaction(db, () => {
    for (const table of DEMO_TABLES) run(`DELETE FROM ${table}`);
    for (const s of data.syncs)
      run(
        `INSERT INTO sync (id, received_at, collected_at, local_date, collector_version, via, raw_dir, season,
           playlists, rated, history_points, seasons, has_lifetime)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        s.id,
        s.receivedAt,
        s.collectedAt,
        s.localDate,
        s.collectorVersion,
        s.via,
        s.rawDir,
        s.season,
        data.snapshots.filter((row) => row.syncId === s.id).length,
        data.snapshots.filter((row) => row.syncId === s.id && row.rating !== null).length,
        data.historyPoints.filter((row) => row.date <= s.localDate).length,
        0,
        data.lifetimes.some((row) => row.syncId === s.id) ? 1 : 0,
      );
    for (const s of data.snapshots)
      run(
        `INSERT INTO snapshot
           (sync_id, playlist_id, season, rating, tier_id, division_id, matches_played,
            win_streak, percentile, season_peak, to_next_division,
            to_previous_division)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        s.syncId,
        s.playlistId,
        s.season,
        s.rating,
        s.tierId,
        s.divisionId,
        s.matchesPlayed,
        s.winStreak,
        s.percentile,
        s.seasonPeak,
        s.toNextDivision,
        s.toPreviousDivision,
      );
    for (const l of data.lifetimes)
      run(
        `INSERT INTO lifetime
           (sync_id, wins, goals, mvps, saves, assists, shots, score, reward_level, reward_wins)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        l.syncId,
        l.wins,
        l.goals,
        l.mvps,
        l.saves,
        l.assists,
        l.shots,
        l.score,
        l.rewardLevel,
        l.rewardWins,
      );
    for (const h of data.historyPoints)
      run(
        'INSERT INTO history_point (playlist_id, date, rating, tier_id, division_id) VALUES (?, ?, ?, ?, ?)',
        h.playlistId,
        h.date,
        h.rating,
        h.tierId,
        h.divisionId,
      );
    for (const r of data.seasonResults)
      run(
        `INSERT INTO season_result
           (season, playlist_id, rating, tier_id, division_id, matches_played, season_peak)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        r.season,
        r.playlistId,
        r.rating,
        r.tierId,
        r.divisionId,
        r.matchesPlayed,
        r.seasonPeak,
      );
    for (const m of data.matchResults)
      run(
        `INSERT INTO match_result
           (playlist_id, season, season_count, result, rating_after, played_at, sync_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        m.playlistId,
        m.season,
        m.seasonCount,
        m.result,
        m.ratingAfter,
        m.playedAt,
        m.syncId,
      );
    for (const d of data.distributions)
      run(
        `INSERT INTO distribution (sync_id, playlist_id, tier_id, division, players)
         VALUES (?, ?, ?, ?, ?)`,
        d.syncId,
        d.playlistId,
        d.tierId,
        d.division,
        d.players,
      );
    for (const p of data.allTimePeaks)
      run(
        `INSERT INTO all_time_peak (playlist_id, rating, tier_id, division_id, season)
         VALUES (?, ?, ?, ?, ?)`,
        p.playlistId,
        p.rating,
        p.tierId,
        p.divisionId,
        p.season,
      );
  });
  db.exec(`PRAGMA user_version = ${DEMO_DATA_VERSION}`);
}

/**
 * Seeds the demo rows when the database has no sync yet, or was seeded by an older generator
 * (its `user_version` is not `DEMO_DATA_VERSION`). Returns whether it did.
 */
export function ensureDemoData(db: Db): boolean {
  const row = db.prepare('SELECT count(*) AS n FROM sync').get() as { n: number };
  const version = db.prepare('PRAGMA user_version').get() as { user_version: number };
  if (row.n > 0 && version.user_version === DEMO_DATA_VERSION) return false;
  seedDemo(db);
  return true;
}
