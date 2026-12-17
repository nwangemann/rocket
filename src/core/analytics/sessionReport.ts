// The session report: what changed between the latest sync and the one before it, per playlist
// (rating, matches, wins and losses, rank, streak) and in the lifetime counts (change and rate per
// match beside the 30-day rate).

import type { LifetimeDay } from '../api/types.ts';
import { tierName } from '../tracker/constants.ts';
import type { SnapshotRow } from '../tracker/types.ts';
import {
  matchesBetween,
  perMatch,
  rate30,
  type LifetimeStat,
  type PlaylistCount,
} from './perMatch.ts';
import {
  DEFAULT_STEP,
  cleanWins,
  intervalResult,
  type IntervalResult,
  type StoredMatch,
} from './results.ts';

/** The lifetime counts a report compares, in the order it lists them. */
export const REPORT_STATS: readonly LifetimeStat[] = [
  'wins',
  'goals',
  'assists',
  'saves',
  'shots',
  'mvps',
];

export type ReportSnapshot = Pick<
  SnapshotRow,
  'playlistId' | 'season' | 'rating' | 'tierId' | 'divisionId' | 'matchesPlayed' | 'winStreak'
>;

/** One sync as the report reads it. */
export type ReportSync = {
  id: number;
  receivedAt: string;
  localDate: string;
  /** The latest snapshot of every playlist seen up to this sync, carried over syncs without it. */
  snapshots: readonly ReportSnapshot[];
  /** This sync's lifetime counts; null when it brought none. */
  lifetime: Readonly<Record<LifetimeStat, number | null>> | null;
};

export type Rank = { tierId: number | null; divisionId: number | null; label: string };

export type ReportPlaylist = {
  playlistId: number;
  ratingFrom: number | null;
  ratingTo: number | null;
  /** Null when either rating is unknown. */
  change: number | null;
  /** Null across a season change or when a count is unknown. */
  matches: number | null;
  result: IntervalResult | null;
  /** Only when the tier or division changed. */
  rank: { from: Rank; to: Rank } | null;
  /** The later snapshot's `winStreak`: positive for wins, negative for losses. */
  streak: number | null;
};

export type ReportLifetime = {
  stat: LifetimeStat;
  change: number;
  /** Matches all playlists counted over the pair; null when not known. */
  matches: number | null;
  /** Per counted match, one decimal; null without matches. */
  rate: number | null;
  /** The 30-day rate at the later sync; null without one. */
  rate30: number | null;
  /** The rate against the 30-day rate, by the rounded values; null when either is missing. */
  comparison: 'above' | 'below' | 'same' | null;
};

export type SessionReport = {
  syncId: number;
  previousSyncId: number;
  receivedAt: string;
  previousReceivedAt: string;
  /** Matches all playlists counted between the two syncs; null when not known. */
  matches: number | null;
  /** Playlists whose season count or rating changed, most matches first. Empty: nothing moved. */
  playlists: ReportPlaylist[];
  /** Lifetime counts that moved; empty when no playlist moved. */
  lifetime: ReportLifetime[];
};

/** "Diamond II div 3"; the tier alone without a division. */
export function rankLabel(tierId: number | null, divisionId: number | null): string {
  const tier = tierName(tierId);
  return divisionId === null ? tier : `${tier} div ${divisionId + 1}`;
}

const rankOf = (s: ReportSnapshot): Rank => ({
  tierId: s.tierId,
  divisionId: s.divisionId,
  label: rankLabel(s.tierId, s.divisionId),
});

const countOf = (s: ReportSnapshot): PlaylistCount => ({
  playlistId: s.playlistId,
  season: s.season,
  matchesPlayed: s.matchesPlayed,
});

function playlistMatches(then: ReportSnapshot | undefined, now: ReportSnapshot): number | null {
  if (!then || then.season !== now.season) return null;
  if (then.matchesPlayed === null || now.matchesPlayed === null) return null;
  const played = now.matchesPlayed - then.matchesPlayed;
  return played < 0 ? null : played;
}

function moved(then: ReportSnapshot | undefined, now: ReportSnapshot): boolean {
  if (!then) return now.matchesPlayed !== null || now.rating !== null;
  return (
    then.season !== now.season ||
    then.matchesPlayed !== now.matchesPlayed ||
    then.rating !== now.rating
  );
}

/**
 * The report for a pair of syncs. `steps` is the rating step per match of each playlist (from its
 * series); `lifetimeRows` are the rows up to and including the later sync, oldest first, for the
 * 30-day rate.
 */
export function sessionReport(input: {
  earlier: ReportSync;
  later: ReportSync;
  stored: readonly StoredMatch[];
  steps: ReadonlyMap<number, number>;
  lifetimeRows: readonly LifetimeDay[];
}): SessionReport {
  const { earlier, later, stored, steps, lifetimeRows } = input;
  const before = new Map(earlier.snapshots.map((s) => [s.playlistId, s]));
  const earlierCounts = earlier.snapshots.map(countOf);
  const laterCounts = later.snapshots.map(countOf);
  const winsThen = earlier.lifetime?.wins ?? null;
  const winsNow = later.lifetime?.wins ?? null;
  const clean = cleanWins(
    earlierCounts,
    laterCounts,
    winsThen === null || winsNow === null ? null : winsNow - winsThen,
  );

  const playlists: ReportPlaylist[] = [];
  for (const now of later.snapshots) {
    const then = before.get(now.playlistId);
    if (!moved(then, now)) continue;
    const matches = playlistMatches(then, now);
    const change = then?.rating == null || now.rating === null ? null : now.rating - then.rating;
    const result =
      change === null
        ? null
        : intervalResult(
            {
              playlistId: now.playlistId,
              date: later.localDate,
              season: now.season,
              fromCount: then?.matchesPlayed ?? null,
              toCount: now.matchesPlayed,
              matches,
              change,
              cleanWins:
                clean && clean.playlistId === now.playlistId && clean.matches === matches
                  ? clean.wins
                  : null,
            },
            stored,
            steps.get(now.playlistId) ?? DEFAULT_STEP,
          );
    playlists.push({
      playlistId: now.playlistId,
      ratingFrom: then?.rating ?? null,
      ratingTo: now.rating,
      change,
      matches,
      result,
      rank:
        then && (then.tierId !== now.tierId || then.divisionId !== now.divisionId)
          ? { from: rankOf(then), to: rankOf(now) }
          : null,
      streak: now.winStreak,
    });
  }
  playlists.sort((a, b) => (b.matches ?? -1) - (a.matches ?? -1) || a.playlistId - b.playlistId);

  const matches = matchesBetween(earlierCounts, laterCounts);
  const lifetime: ReportLifetime[] = [];
  if (playlists.length > 0 && earlier.lifetime && later.lifetime)
    for (const stat of REPORT_STATS) {
      const then = earlier.lifetime[stat];
      const now = later.lifetime[stat];
      if (then === null || now === null || now === then) continue;
      const rate = perMatch(now - then, matches);
      const thirty = rate30(lifetimeRows, stat)?.rate ?? null;
      lifetime.push({
        stat,
        change: now - then,
        matches,
        rate,
        rate30: thirty,
        comparison:
          rate === null || thirty === null
            ? null
            : rate > thirty
              ? 'above'
              : rate < thirty
                ? 'below'
                : 'same',
      });
    }

  return {
    syncId: later.id,
    previousSyncId: earlier.id,
    receivedAt: later.receivedAt,
    previousReceivedAt: earlier.receivedAt,
    matches,
    playlists,
    lifetime,
  };
}
