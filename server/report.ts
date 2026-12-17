// The session report of a sync: that sync against the one before it, failed syncs (no playlist
// came back) left out.

import type { LifetimeStat } from '../src/core/analytics/perMatch.ts';
import {
  sessionReport,
  type ReportSnapshot,
  type ReportSync,
  type SessionReport,
} from '../src/core/analytics/sessionReport.ts';
import type { SeriesResponse } from '../src/core/api/types.ts';
import type { Db } from './db.ts';
import { lifetimeRows } from './overview.ts';
import { storedMatches } from './results.ts';

type SyncRow = {
  id: number;
  received_at: string;
  local_date: string;
  playlists: number | null;
  lifetime: number | null;
} & Record<LifetimeStat, number | null>;

type SnapshotDbRow = {
  sync_id: number;
  playlist_id: number;
  season: number | null;
  rating: number | null;
  tier_id: number | null;
  division_id: number | null;
  matches_played: number | null;
  win_streak: number | null;
};

/** Whether a sync with this id is stored. */
export function syncExists(db: Db, id: number): boolean {
  return db.prepare('SELECT 1 FROM sync WHERE id = ?').get(id) !== undefined;
}

/**
 * The report for sync `id`, or for the latest good sync when `id` is null. Null for a failed
 * sync, for the first good one and when there is none. `series` gives each playlist's step.
 */
export function reportFor(
  db: Db,
  id: number | null,
  series: readonly Pick<SeriesResponse, 'playlistId' | 'step'>[],
): SessionReport | null {
  const syncs = db
    .prepare(
      `SELECT sync.id, sync.received_at, sync.local_date, sync.playlists, l.sync_id AS lifetime,
              l.wins, l.goals, l.mvps, l.saves, l.assists, l.shots
       FROM sync LEFT JOIN lifetime l ON l.sync_id = sync.id ORDER BY sync.received_at, sync.id`,
    )
    .all() as SyncRow[];
  const good = syncs.filter((s) => (s.playlists ?? 0) > 0);
  const at = id === null ? good.length - 1 : good.findIndex((s) => s.id === id);
  const later = good[at];
  const earlier = good[at - 1];
  if (!later || !earlier) return null;

  const snapshots = db
    .prepare(
      `SELECT sync_id, playlist_id, season, rating, tier_id, division_id, matches_played,
              win_streak FROM snapshot`,
    )
    .all() as SnapshotDbRow[];
  const bySync = new Map<number, ReportSnapshot[]>();
  for (const s of snapshots) {
    const list = bySync.get(s.sync_id) ?? [];
    list.push({
      playlistId: s.playlist_id,
      season: s.season,
      rating: s.rating,
      tierId: s.tier_id,
      divisionId: s.division_id,
      matchesPlayed: s.matches_played,
      winStreak: s.win_streak,
    });
    bySync.set(s.sync_id, list);
  }

  // Walk every sync in order, carrying each playlist's latest snapshot forward, as `lifetimeRows`.
  const latest = new Map<number, ReportSnapshot>();
  const states = new Map<number, ReportSync>();
  let lifetimeSeen = 0;
  let lifetimeUpToLater = 0;
  for (const s of syncs) {
    for (const snap of bySync.get(s.id) ?? []) latest.set(snap.playlistId, snap);
    if (s.lifetime !== null) lifetimeSeen += 1;
    if (s.id === earlier.id || s.id === later.id)
      states.set(s.id, {
        id: s.id,
        receivedAt: s.received_at,
        localDate: s.local_date,
        snapshots: [...latest.values()].toSorted((a, b) => a.playlistId - b.playlistId),
        lifetime:
          s.lifetime === null
            ? null
            : {
                wins: s.wins,
                goals: s.goals,
                mvps: s.mvps,
                saves: s.saves,
                assists: s.assists,
                shots: s.shots,
              },
      });
    if (s.id === later.id) {
      lifetimeUpToLater = lifetimeSeen;
      break;
    }
  }
  const before = states.get(earlier.id);
  const after = states.get(later.id);
  if (!before || !after) return null;

  const steps = new Map<number, number>();
  for (const s of series) if (s.step) steps.set(s.playlistId, s.step.step);
  return sessionReport({
    earlier: before,
    later: after,
    stored: storedMatches(db),
    steps,
    lifetimeRows: lifetimeRows(db).slice(0, lifetimeUpToLater),
  });
}
