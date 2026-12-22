import type {
  LifetimeDay,
  Overview,
  OverviewSnapshot,
  Status,
  SyncRecord,
  SyncVia,
} from '../src/core/api/types.ts';
import { daysBetween } from '../src/core/analytics/dates.ts';
import { matchesBetween, type PlaylistCount } from '../src/core/analytics/perMatch.ts';
import { syncWarnings } from '../src/core/sync/health.ts';
import { failedSeasons, seasonsToAsk, type SeasonFailure } from '../src/core/sync/seasons.ts';
import type { AllTimePeakRow, LifetimeRow, SeasonResultRow } from '../src/core/tracker/types.ts';
import type { Db } from './db.ts';

type Row = Record<string, string | number | null>;

/** The newest snapshot of each playlist (from the latest sync that carries it). */
function latestSnapshots(db: Db): OverviewSnapshot[] {
  const rows = db
    .prepare(
      `SELECT * FROM (
         SELECT s.*, sync.local_date AS local_date, row_number() OVER (
           PARTITION BY s.playlist_id ORDER BY sync.received_at DESC, sync.id DESC
         ) AS age
         FROM snapshot s JOIN sync ON sync.id = s.sync_id
       ) WHERE age = 1 ORDER BY playlist_id`,
    )
    .all() as Row[];
  return rows.map((r) => ({
    playlistId: r.playlist_id as number,
    season: r.season as number | null,
    rating: r.rating as number | null,
    tierId: r.tier_id as number | null,
    divisionId: r.division_id as number | null,
    matchesPlayed: r.matches_played as number | null,
    winStreak: r.win_streak as number | null,
    percentile: r.percentile as number | null,
    seasonPeak: r.season_peak as number | null,
    toNextDivision: r.to_next_division as number | null,
    toPreviousDivision: r.to_previous_division as number | null,
    localDate: r.local_date as string,
  }));
}

function latestLifetime(db: Db): Overview['lifetime'] {
  const r = db
    .prepare(
      `SELECT l.*, sync.local_date AS local_date FROM lifetime l
       JOIN sync ON sync.id = l.sync_id ORDER BY sync.received_at DESC, sync.id DESC LIMIT 1`,
    )
    .get() as Row | undefined;
  if (!r) return null;
  const lifetime: LifetimeRow = {
    wins: r.wins as number | null,
    goals: r.goals as number | null,
    mvps: r.mvps as number | null,
    saves: r.saves as number | null,
    assists: r.assists as number | null,
    shots: r.shots as number | null,
    score: r.score as number | null,
    rewardLevel: r.reward_level as number | null,
    rewardWins: r.reward_wins as number | null,
  };
  return { ...lifetime, localDate: r.local_date as string };
}

/** The match counts of every sync that brought snapshots, by sync id. */
function playlistCounts(db: Db): Map<number, PlaylistCount[]> {
  const rows = db
    .prepare('SELECT sync_id, playlist_id, season, matches_played FROM snapshot')
    .all() as Row[];
  const bySync = new Map<number, PlaylistCount[]>();
  for (const r of rows) {
    const id = r.sync_id as number;
    const list = bySync.get(id) ?? [];
    list.push({
      playlistId: r.playlist_id as number,
      season: r.season as number | null,
      matchesPlayed: r.matches_played as number | null,
    });
    bySync.set(id, list);
  }
  return bySync;
}

/** One row per sync with the lifetime counts and the matches since the row before, ascending. */
export function lifetimeRows(db: Db): LifetimeDay[] {
  const rows = db
    .prepare(
      `SELECT sync.id, sync.local_date, l.sync_id AS lifetime, l.wins, l.goals, l.mvps, l.saves,
              l.assists, l.shots
       FROM sync LEFT JOIN lifetime l ON l.sync_id = sync.id ORDER BY sync.received_at, sync.id`,
    )
    .all() as Row[];
  const counts = playlistCounts(db);
  // The latest count of each playlist, carried forward over syncs that do not list it.
  const latest = new Map<number, PlaylistCount>();
  let previous: PlaylistCount[] = [];
  const out: LifetimeDay[] = [];
  for (const r of rows) {
    for (const count of counts.get(r.id as number) ?? []) latest.set(count.playlistId, count);
    if (r.lifetime === null) continue;
    const now = [...latest.values()];
    out.push({
      localDate: r.local_date as string,
      wins: r.wins as number | null,
      goals: r.goals as number | null,
      mvps: r.mvps as number | null,
      saves: r.saves as number | null,
      assists: r.assists as number | null,
      shots: r.shots as number | null,
      matchesSince: out.length === 0 ? null : matchesBetween(previous, now),
    });
    previous = now;
  }
  return out;
}

function allTimePeaks(db: Db): AllTimePeakRow[] {
  return (db.prepare('SELECT * FROM all_time_peak ORDER BY playlist_id').all() as Row[]).map(
    (r) => ({
      playlistId: r.playlist_id as number,
      rating: r.rating as number | null,
      tierId: r.tier_id as number | null,
      divisionId: r.division_id as number | null,
      season: r.season as number | null,
    }),
  );
}

/** Season results, newest first. The empty-season markers (playlist id below 0) are left out. */
function seasonResults(db: Db): SeasonResultRow[] {
  return (
    db
      .prepare(
        'SELECT * FROM season_result WHERE playlist_id >= 0 ORDER BY season DESC, playlist_id',
      )
      .all() as Row[]
  ).map((r) => ({
    season: r.season as number,
    playlistId: r.playlist_id as number,
    rating: r.rating as number | null,
    tierId: r.tier_id as number | null,
    divisionId: r.division_id as number | null,
    matchesPlayed: r.matches_played as number | null,
    seasonPeak: r.season_peak as number | null,
  }));
}

export function overview(db: Db): Overview {
  return {
    playlists: latestSnapshots(db),
    lifetime: latestLifetime(db),
    allTimePeaks: allTimePeaks(db),
    seasonResults: seasonResults(db),
  };
}

export function lastSync(db: Db): Status['lastSync'] {
  const r = db
    .prepare('SELECT received_at, via FROM sync ORDER BY received_at DESC, id DESC LIMIT 1')
    .get() as { received_at: string; via: SyncVia } | undefined;
  return r ? { receivedAt: r.received_at, via: r.via } : null;
}

/** For each sync id, the requests that failed at any sync received before it. */
function failedBeforeEach(db: Db): Map<number, Set<string>> {
  const rows = db.prepare('SELECT id, failed FROM sync ORDER BY received_at, id').all() as {
    id: number;
    failed: string;
  }[];
  const seen = new Set<string>();
  const before = new Map<number, Set<string>>();
  for (const r of rows) {
    before.set(r.id, new Set(seen));
    for (const name of JSON.parse(r.failed) as string[]) seen.add(name);
  }
  return before;
}

/** The newest `limit` syncs with their warnings, newest first. */
export function recentSyncs(db: Db, limit: number): SyncRecord[] {
  // One more than asked for: the oldest one listed is judged against the sync before it.
  const rows = db
    .prepare('SELECT * FROM sync ORDER BY received_at DESC, id DESC LIMIT ?')
    .all(limit + 1) as Row[];
  const syncs = rows.map((r) => ({
    id: r.id as number,
    receivedAt: r.received_at as string,
    localDate: r.local_date as string,
    via: r.via as SyncVia,
    playlists: r.playlists as number,
    rated: r.rated as number,
    historyPoints: r.history_points as number | null,
    seasons: r.seasons as number | null,
    hasLifetime: r.has_lifetime === 1,
    failed: JSON.parse(r.failed as string) as string[],
  }));
  const before = failedBeforeEach(db);
  return syncs.slice(0, limit).map((sync, i) => {
    const previous = syncs[i + 1] ?? null;
    return {
      ...sync,
      warnings: syncWarnings(sync, previous, before.get(sync.id)),
      gapDays: previous ? daysBetween(previous.localDate, sync.localDate) : null,
    };
  });
}

/** The greatest sync id (0 without a sync): it changes with every import, also of an older file. */
export function revision(db: Db): number {
  return (db.prepare('SELECT coalesce(max(id), 0) AS id FROM sync').get() as { id: number }).id;
}

/**
 * The past seasons to ask Tracker for: those with no `season_result` row (markers count),
 * less those that failed in the last week (`seasonsToAsk`).
 */
export function missingSeasons(db: Db, currentSeason: number, now: Date): number[] {
  const stored = new Set(
    (db.prepare('SELECT DISTINCT season FROM season_result').all() as { season: number }[]).map(
      (r) => r.season,
    ),
  );
  const failures: SeasonFailure[] = [];
  for (const r of db.prepare('SELECT received_at, failed FROM sync').all() as Row[])
    for (const season of failedSeasons(JSON.parse(r.failed as string) as string[]))
      failures.push({ season, at: r.received_at as string });
  return seasonsToAsk(currentSeason, stored, failures, now);
}
