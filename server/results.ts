// Wins and losses per sync interval of each playlist's day series, for the dashboard.

import { formGuide } from '../src/core/analytics/form.ts';
import { RANKED_PLAYLIST_IDS } from '../src/core/analytics/allocation.ts';
import { dailyMatches } from '../src/core/analytics/dailyMatches.ts';
import type { PlaylistCount } from '../src/core/analytics/perMatch.ts';
import {
  cleanWins,
  resultsFor,
  type Interval,
  type StoredMatch,
} from '../src/core/analytics/results.ts';
import {
  PLAYSTYLE_STATS,
  type CleanInterval,
  type PlaystyleStat,
} from '../src/core/analytics/playstyle.ts';
import type { DailyPoint } from '../src/core/analytics/types.ts';
import type { DayResult, SeasonMarker, SeriesResponse } from '../src/core/api/types.ts';
import type { Db } from './db.ts';

/** What the account looked like after the last sync of a local date. */
type DateState = {
  /** The latest count of every playlist seen so far, carried over syncs that do not list it. */
  counts: PlaylistCount[];
  /** Lifetime wins of that sync; null when it brought no lifetime row. */
  wins: number | null;
  /** The other lifetime totals of that sync; null when it brought no lifetime row. */
  lifetime: Record<PlaystyleStat, number | null> | null;
};

/** The state after the last sync of each local date, by date. */
function dateStates(db: Db): Map<string, DateState> {
  const syncs = db
    .prepare(
      `SELECT sync.id, sync.local_date, l.sync_id AS lifetime, l.wins,
         l.goals, l.assists, l.saves, l.shots, l.mvps
       FROM sync LEFT JOIN lifetime l ON l.sync_id = sync.id ORDER BY sync.received_at, sync.id`,
    )
    .all() as ({
    id: number;
    local_date: string;
    lifetime: number | null;
    wins: number | null;
  } & Record<PlaystyleStat, number | null>)[];
  const snapshots = db
    .prepare('SELECT sync_id, playlist_id, season, matches_played FROM snapshot')
    .all() as {
    sync_id: number;
    playlist_id: number;
    season: number | null;
    matches_played: number | null;
  }[];
  const bySync = new Map<number, PlaylistCount[]>();
  for (const s of snapshots) {
    const list = bySync.get(s.sync_id) ?? [];
    list.push({ playlistId: s.playlist_id, season: s.season, matchesPlayed: s.matches_played });
    bySync.set(s.sync_id, list);
  }
  const latest = new Map<number, PlaylistCount>();
  const states = new Map<string, DateState>();
  for (const sync of syncs) {
    for (const count of bySync.get(sync.id) ?? []) latest.set(count.playlistId, count);
    states.set(sync.local_date, {
      counts: [...latest.values()],
      wins: sync.lifetime === null ? null : sync.wins,
      lifetime:
        sync.lifetime === null
          ? null
          : (Object.fromEntries(PLAYSTYLE_STATS.map((stat) => [stat, sync[stat]])) as Record<
              PlaystyleStat,
              number | null
            >),
    });
  }
  return states;
}

/** The season of the playlist's snapshot in the last sync of each date that carries it. */
function seasonsByDate(db: Db, playlistId: number): Map<string, number | null> {
  const rows = db
    .prepare(
      `SELECT date, season FROM (
         SELECT sync.local_date AS date, snapshot.season, row_number() OVER (
           PARTITION BY sync.local_date ORDER BY sync.received_at DESC, sync.id DESC
         ) AS age
         FROM snapshot JOIN sync ON sync.id = snapshot.sync_id
         WHERE snapshot.playlist_id = ?
       ) WHERE age = 1`,
    )
    .all(playlistId) as { date: string; season: number | null }[];
  return new Map(rows.map((r) => [r.date, r.season]));
}

/** Every stored match result. */
export function storedMatches(db: Db): StoredMatch[] {
  return (
    db.prepare('SELECT playlist_id, season, season_count, result FROM match_result').all() as {
      playlist_id: number;
      season: number;
      season_count: number;
      result: 'win' | 'loss' | null;
    }[]
  ).map((r) => ({
    playlistId: r.playlist_id,
    season: r.season,
    seasonCount: r.season_count,
    result: r.result,
  }));
}

/** The intervals between consecutive sync points of one playlist's series. */
export function intervalsOf(
  playlistId: number,
  points: readonly DailyPoint[],
  markers: readonly SeasonMarker[],
  states: ReadonlyMap<string, DateState>,
  seasons: ReadonlyMap<string, number | null>,
): Interval[] {
  const synced = points.filter((p) => p.source === 'sync');
  const matches = dailyMatches(points, markers);
  const intervals: Interval[] = [];
  for (let i = 1; i < synced.length; i += 1) {
    const from = synced[i - 1];
    const to = synced[i];
    if (!from || !to) continue;
    const n = matches[i]?.matches ?? null;
    const before = states.get(from.date);
    const after = states.get(to.date);
    const winsDifference =
      before?.wins == null || after?.wins == null ? null : after.wins - before.wins;
    const clean = before && after ? cleanWins(before.counts, after.counts, winsDifference) : null;
    intervals.push({
      playlistId,
      date: to.date,
      season: seasons.get(to.date) ?? null,
      fromCount: from.matches,
      toCount: to.matches,
      matches: n,
      change: to.rating - from.rating,
      cleanWins:
        clean && clean.playlistId === playlistId && clean.matches === n ? clean.wins : null,
    });
  }
  return intervals;
}

/** Adds the wins and losses of every sync interval, and the playlist's step, to each series. */
export function withResults(
  db: Db,
  series: readonly Omit<SeriesResponse, 'results' | 'step' | 'form'>[],
): SeriesResponse[] {
  const states = dateStates(db);
  const stored = storedMatches(db);
  return series.map((s) => {
    const seasons = seasonsByDate(db, s.playlistId);
    const intervals = intervalsOf(s.playlistId, s.points, s.seasonMarkers, states, seasons);
    const latest = s.points.findLast((p) => p.source === 'sync');
    const form = latest
      ? formGuide(stored, s.playlistId, seasons.get(latest.date) ?? null, latest.matches)
      : [];
    const { results, steps } = resultsFor(intervals, stored);
    const days: DayResult[] = [];
    intervals.forEach((interval, i) => {
      const result = results[i];
      if (result) days.push({ date: interval.date, ...result });
    });
    return { ...s, results: days, step: steps.get(s.playlistId) ?? null, form };
  });
}

/**
 * The clean intervals of the ranked playlists (one playlist alone played between two syncs, wins
 * known), with the lifetime differences of the playstyle stats, oldest first.
 */
export function cleanIntervals(db: Db, series: readonly SeriesResponse[]): CleanInterval[] {
  const states = dateStates(db);
  const clean: CleanInterval[] = [];
  for (const s of series) {
    if (!RANKED_PLAYLIST_IDS.includes(s.playlistId)) continue;
    const synced = s.points.filter((p) => p.source === 'sync');
    const intervals = intervalsOf(s.playlistId, s.points, s.seasonMarkers, states, new Map());
    intervals.forEach((interval, i) => {
      const from = synced[i];
      if (interval.cleanWins === null || interval.matches === null || interval.matches <= 0) return;
      const before = from ? states.get(from.date)?.lifetime : null;
      const after = states.get(interval.date)?.lifetime;
      const counts = {} as Record<PlaystyleStat, number | null>;
      for (const stat of PLAYSTYLE_STATS) {
        const then = before?.[stat] ?? null;
        const now = after?.[stat] ?? null;
        counts[stat] = then === null || now === null ? null : now - then;
      }
      clean.push({
        date: interval.date,
        playlistId: s.playlistId,
        matches: interval.matches,
        change: interval.change,
        counts,
      });
    });
  }
  return clean.toSorted((a, b) => a.date.localeCompare(b.date) || a.playlistId - b.playlistId);
}
