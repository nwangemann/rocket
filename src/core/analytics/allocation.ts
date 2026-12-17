// Allocation and return: how one season's ranked matches split between the playlists, and what
// each playlist's rating did over the season.

import type { SeasonMarker } from '../api/types.ts';
import { wholeShares } from './shares.ts';
import type { RatingPoint } from './types.ts';

/** The ranked playlists: those whose name says Ranked (1v1, 2v2, 3v3, 4v4). */
export const RANKED_PLAYLIST_IDS: readonly number[] = [10, 11, 13, 61];

export type AllocationInput = {
  /** The latest snapshot of each playlist. */
  snapshots: readonly { playlistId: number; season: number | null; matchesPlayed: number | null }[];
  seasonResults: readonly { season: number; playlistId: number; matchesPlayed: number | null }[];
  series: readonly { playlistId: number; points: readonly RatingPoint[] }[];
  /** The first sync date of each season, ascending. */
  markers: readonly SeasonMarker[];
};

export type AllocationRow = {
  playlistId: number;
  matches: number;
  /** Whole percentage of the season's ranked matches; the rows add up to 100. */
  share: number;
  /** Last rating in the season minus the first on or after its marker; null under two points. */
  change: number | null;
  /** Change per match, one decimal; null with no change. */
  perMatch: number | null;
};

export type Allocation = { season: number; total: number; rows: AllocationRow[] };

/** A playlist's matches in a season: the latest snapshot when it is of that season, else the season result. */
function matchesIn(input: AllocationInput, playlistId: number, season: number): number | null {
  const snapshot = input.snapshots.find(
    (s) => s.playlistId === playlistId && s.season === season && s.matchesPlayed !== null,
  );
  if (snapshot) return snapshot.matchesPlayed;
  return (
    input.seasonResults.find((r) => r.playlistId === playlistId && r.season === season)
      ?.matchesPlayed ?? null
  );
}

/** The seasons with at least one ranked match, newest first. */
export function allocationSeasons(input: AllocationInput): number[] {
  const seasons = new Set<number>();
  for (const row of [...input.snapshots, ...input.seasonResults]) {
    if (row.season === null || !RANKED_PLAYLIST_IDS.includes(row.playlistId)) continue;
    if ((matchesIn(input, row.playlistId, row.season) ?? 0) > 0) seasons.add(row.season);
  }
  return [...seasons].toSorted((a, b) => b - a);
}

/** Rating change over a season: from the first point on or after its marker to the last before the next. */
function changeIn(
  points: readonly RatingPoint[],
  markers: readonly SeasonMarker[],
  season: number,
): number | null {
  const start = markers.find((m) => m.season === season)?.date;
  if (start === undefined) return null;
  const end = markers.find((m) => m.season > season)?.date;
  const inSeason = points.filter((p) => p.date >= start && (end === undefined || p.date < end));
  const first = inSeason[0];
  const last = inSeason.at(-1);
  return first && last && inSeason.length >= 2 ? last.rating - first.rating : null;
}

/** Change per match to one decimal, halves away from zero. */
export function perMatch(change: number | null, matches: number): number | null {
  if (change === null || matches <= 0) return null;
  const tenths = Math.round(Math.abs(change / matches) * 10) / 10;
  return change < 0 ? -tenths : tenths;
}

/** One season's ranked playlists with matches, most matches first. */
export function allocation(input: AllocationInput, season: number): Allocation {
  const played = RANKED_PLAYLIST_IDS.flatMap((playlistId) => {
    const matches = matchesIn(input, playlistId, season) ?? 0;
    return matches > 0 ? [{ playlistId, matches }] : [];
  }).toSorted((a, b) => b.matches - a.matches || a.playlistId - b.playlistId);
  const shares = wholeShares(played.map((p) => p.matches));
  const rows = played.map(({ playlistId, matches }, i) => {
    const points = input.series.find((s) => s.playlistId === playlistId)?.points ?? [];
    const change = changeIn(points, input.markers, season);
    return {
      playlistId,
      matches,
      share: shares[i] ?? 0,
      change,
      perMatch: perMatch(change, matches),
    };
  });
  return { season, total: played.reduce((n, p) => n + p.matches, 0), rows };
}
