import { addDays } from '../src/core/analytics/dates.ts';
import { parseHistory, parseProfile, parseSeasonSegments } from '../src/core/tracker/parse.ts';
import { MAIN_PLAYLIST_IDS } from '../src/core/tracker/constants.ts';
import { parseDistribution } from '../src/core/tracker/distribution.ts';
import { parseSessions } from '../src/core/tracker/sessions.ts';
import type {
  DistributionRow,
  MatchResultRow,
  SeasonResultRow,
} from '../src/core/tracker/types.ts';
import { transaction, type Db } from './db.ts';
import { RAW_KEY, writeRaw } from './raw.ts';

export type IngestVia = 'bookmarklet' | 'file' | 'demo' | 'rebuild';

/** What the bookmarklet sends to the server, and what a downloaded sync file holds. */
export type IngestPayload = {
  collectorVersion: number;
  collectedAt: string;
  profilePath: string;
  payloads: {
    profile: any;
    history?: any;
    sessions?: any;
    seasons?: Record<string, any>;
    /**
     * One response per ranked playlist, keyed by playlist id. The bookmarklet (version 1) does not
     * send it; demo syncs carry it as version 2.
     */
    distribution?: Record<string, any>;
  };
};

export type IngestOptions = {
  /** `ROCKET_PLAYER`: the profile's handle must equal it, case-insensitively. */
  player: string;
  now?: () => Date;
  /** IANA time zone for `local_date`; default is this machine's. */
  timeZone?: string;
  /** For a rebuild: the original receive time, and the raw folder the payload was read from. */
  receivedAt?: string;
  rawDir?: string | null;
};

export type IngestResult = {
  ok: true;
  syncId: number;
  points: number;
  seasons: number;
  /** The file was stored before: `syncId` is that sync and nothing was written. */
  duplicate?: true;
};

/** `status` is the HTTP status the route answers with. */
export class IngestError extends Error {
  status: 400 | 422;
  constructor(status: 400 | 422, message: string) {
    super(message);
    this.name = 'IngestError';
    this.status = status;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A request that failed in the collector is stored as `{ error }`. */
function isFailure(value: unknown): boolean {
  return isRecord(value) && 'error' in value;
}

/**
 * An object keyed by season or playlist number only. The keys become file names in the raw
 * folder, so anything else (a path, above all) is refused before a byte is written.
 */
function hasNumberKeys(value: unknown): boolean {
  return isRecord(value) && Object.keys(value).every((key) => RAW_KEY.test(key));
}

function validate(body: unknown): IngestPayload {
  if (!isRecord(body)) throw new IngestError(400, 'This is not a Rocket sync file');
  if (typeof body.collectorVersion !== 'number')
    throw new IngestError(400, 'The sync has no collector version');
  if (typeof body.collectedAt !== 'string')
    throw new IngestError(400, 'The sync has no collection time');
  if (typeof body.profilePath !== 'string')
    throw new IngestError(400, 'The sync has no profile address');
  const payloads = body.payloads;
  if (!isRecord(payloads)) throw new IngestError(400, 'The sync holds no data');
  if (!isRecord(payloads.profile) || 'error' in payloads.profile)
    throw new IngestError(400, 'The profile is missing or failed');
  if (payloads.seasons !== undefined && !hasNumberKeys(payloads.seasons))
    throw new IngestError(400, 'The past seasons are not readable');
  if (payloads.distribution !== undefined && !hasNumberKeys(payloads.distribution))
    throw new IngestError(400, 'The distributions are not readable');
  return body as unknown as IngestPayload;
}

/** A gaming day starts at this wall-clock hour: play after midnight belongs to the evening before. */
const DAY_START_HOUR = 4;

/** The gaming day (`YYYY-MM-DD`) of an instant in a time zone. */
export function localDate(at: Date, timeZone?: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const date = `${part('year')}-${part('month')}-${part('day')}`;
  return Number(part('hour')) < DAY_START_HOUR ? addDays(date, -1) : date;
}

/** The instant a payload says it was collected, as ISO UTC; null when invalid or in the future. */
function collectedTime(payload: IngestPayload, now: Date): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T/.test(payload.collectedAt)) return null;
  const at = new Date(payload.collectedAt);
  return Number.isNaN(at.getTime()) || at > now ? null : at.toISOString();
}

/**
 * The sessions' matches that count in the sync's current season. A match whose count is above
 * the playlist's count in this profile was played in an earlier season and is left out, since
 * the response carries no season.
 */
function matchResults(
  profile: ReturnType<typeof parseProfile>,
  sessions: unknown,
): (MatchResultRow & { season: number })[] {
  const season = profile.currentSeason;
  if (season === null) return [];
  const counts = new Map(profile.snapshots.map((s) => [s.playlistId, s.matchesPlayed]));
  return parseSessions(sessions)
    .matches.filter((m) => {
      const count = counts.get(m.playlistId);
      return count === undefined || count === null || m.seasonCount <= count;
    })
    .map((m) => ({ ...m, season }));
}

/** How a failed distribution request is named in the sync's `failed` list. */
const SHORT_NAMES: Readonly<Record<number, string>> = { 10: '1v1', 11: '2v2', 13: '3v3' };

/**
 * The distribution rows of each ranked playlist in the payload, and the names of the requests
 * that failed. A key that is not a ranked playlist id is ignored.
 */
function distributions(payload: Record<string, unknown> | undefined): {
  rows: (DistributionRow & { playlistId: number })[];
  failed: string[];
} {
  const rows: (DistributionRow & { playlistId: number })[] = [];
  const failed: string[] = [];
  for (const [key, value] of Object.entries(payload ?? {})) {
    const playlistId = /^\d+$/.test(key) ? Number(key) : null;
    if (playlistId === null || !MAIN_PLAYLIST_IDS.includes(playlistId)) continue;
    if (isFailure(value)) {
      failed.push(`${SHORT_NAMES[playlistId]} distribution`);
      continue;
    }
    for (const row of parseDistribution(value).rows) rows.push({ ...row, playlistId });
  }
  return { rows, failed };
}

const SEASON_RESULT_SQL = `
  INSERT INTO season_result
    (season, playlist_id, rating, tier_id, division_id, matches_played, season_peak)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  ON CONFLICT (season, playlist_id)`;
const SEASON_RESULT_UPDATE = `DO UPDATE SET
    rating = excluded.rating, tier_id = excluded.tier_id, division_id = excluded.division_id,
    matches_played = excluded.matches_played, season_peak = excluded.season_peak`;
const HISTORY_UPDATE = `DO UPDATE SET
    rating = excluded.rating, tier_id = excluded.tier_id, division_id = excluded.division_id`;

/**
 * Stores one sync. Raw payload files are written first (the source of truth for a rebuild),
 * then everything goes into the database in one transaction. A wrong player or a malformed
 * body throws an `IngestError` and nothing is stored.
 */
export function ingest(
  db: Db,
  body: unknown,
  via: IngestVia,
  rawRoot: string,
  options: IngestOptions,
): IngestResult {
  const payload = validate(body);
  const profile = parseProfile(payload.payloads.profile);
  if (profile.handle === null || profile.handle.toLowerCase() !== options.player.toLowerCase())
    throw new IngestError(422, 'This profile is not the configured player');

  const now = options.now?.() ?? new Date();
  // A file counts for when it was collected, however much later it is imported.
  const collected = via === 'file' ? collectedTime(payload, now) : null;
  if (collected !== null) {
    const stored = db
      .prepare('SELECT id FROM sync WHERE collected_at IN (?, ?) ORDER BY id LIMIT 1')
      .get(payload.collectedAt, collected) as { id: number } | undefined;
    if (stored) return { ok: true, syncId: stored.id, points: 0, seasons: 0, duplicate: true };
  }
  const receivedAt = options.receivedAt ?? collected ?? now.toISOString();
  const date = localDate(new Date(receivedAt), options.timeZone);
  const keepsRaw = via !== 'demo' && via !== 'rebuild';
  const rawDir = keepsRaw ? writeRaw(rawRoot, receivedAt, payload) : (options.rawDir ?? null);

  const history = parseHistory(payload.payloads.history);
  const matches = matchResults(profile, payload.payloads.sessions);
  const seasonRows: SeasonResultRow[] = [...profile.seasonResults];
  let seasons = 0;
  const failed: string[] = [];
  if (isFailure(payload.payloads.history)) failed.push('history');
  if (isFailure(payload.payloads.sessions)) failed.push('sessions');
  const distribution = distributions(payload.payloads.distribution);
  failed.push(...distribution.failed);
  const markers: number[] = [];
  for (const [key, value] of Object.entries(payload.payloads.seasons ?? {})) {
    const season = /^\d+$/.test(key) ? Number(key) : null;
    if (season === null) continue;
    if (isFailure(value)) {
      failed.push(`season ${season}`);
      continue;
    }
    seasons += 1;
    const rows = parseSeasonSegments(value, season);
    if (rows.length === 0) markers.push(season);
    else seasonRows.push(...rows);
  }

  const hasTotals =
    profile.lifetime !== null && Object.values(profile.lifetime).some((v) => v !== null);

  const run = (sql: string, ...values: (string | number | null)[]) =>
    db.prepare(sql).run(...values);

  const syncId = transaction(db, () => {
    const newest = db.prepare('SELECT max(received_at) AS at FROM sync').get() as {
      at: string | null;
    };
    // A sync older than the newest one only fills holes: what is stored is more recent.
    const older = newest.at !== null && receivedAt < newest.at;
    const inserted = run(
      `INSERT INTO sync (received_at, collected_at, local_date, collector_version, via, raw_dir, season,
         playlists, rated, history_points, seasons, has_lifetime, failed)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      receivedAt,
      payload.collectedAt,
      date,
      payload.collectorVersion,
      via,
      rawDir,
      profile.currentSeason,
      profile.snapshots.length,
      profile.snapshots.filter((s) => s.rating !== null).length,
      history.length,
      seasons,
      hasTotals ? 1 : 0,
      JSON.stringify(failed),
    );
    const id = Number(inserted.lastInsertRowid);

    for (const s of profile.snapshots)
      run(
        `INSERT OR REPLACE INTO snapshot
           (sync_id, playlist_id, season, rating, tier_id, division_id, matches_played,
            win_streak, percentile, season_peak, to_next_division,
            to_previous_division)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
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

    const l = profile.lifetime;
    if (l)
      run(
        `INSERT INTO lifetime
           (sync_id, wins, goals, mvps, saves, assists, shots, score, reward_level, reward_wins)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id,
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

    for (const h of history)
      run(
        `INSERT INTO history_point (playlist_id, date, rating, tier_id, division_id)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (playlist_id, date) ${older ? 'DO NOTHING' : HISTORY_UPDATE}`,
        h.playlistId,
        h.date,
        h.rating,
        h.tierId,
        h.divisionId,
      );

    for (const r of seasonRows)
      run(
        `${SEASON_RESULT_SQL} ${older ? 'DO NOTHING' : SEASON_RESULT_UPDATE}`,
        r.season,
        r.playlistId,
        r.rating,
        r.tierId,
        r.divisionId,
        r.matchesPlayed,
        r.seasonPeak,
      );
    // A season that came back empty keeps one marker row so it is not asked for again.
    for (const season of markers)
      run(
        'INSERT INTO season_result (season, playlist_id) VALUES (?, -1) ON CONFLICT DO NOTHING',
        season,
      );

    // The first sync that sees a match keeps it, whatever order the syncs are stored in.
    for (const m of matches)
      run(
        `INSERT INTO match_result
           (playlist_id, season, season_count, result, rating_after, played_at, sync_id)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT DO NOTHING`,
        m.playlistId,
        m.season,
        m.seasonCount,
        m.result,
        m.ratingAfter,
        m.playedAt,
        id,
      );

    for (const d of distribution.rows)
      run(
        `INSERT INTO distribution (sync_id, playlist_id, tier_id, division, players)
         VALUES (?, ?, ?, ?, ?)`,
        id,
        d.playlistId,
        d.tierId,
        d.division,
        d.players,
      );

    // A profile without peaks (a thin sync) keeps the stored ones.
    if (older || profile.allTimePeaks.length === 0) return id;
    run('DELETE FROM all_time_peak');
    for (const p of profile.allTimePeaks)
      run(
        `INSERT OR REPLACE INTO all_time_peak
           (playlist_id, rating, tier_id, division_id, season) VALUES (?, ?, ?, ?, ?)`,
        p.playlistId,
        p.rating,
        p.tierId,
        p.divisionId,
        p.season,
      );
    return id;
  });

  return { ok: true, syncId, points: history.length, seasons };
}
