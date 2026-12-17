// Lifetime counts per match. The matches are those the playlists counted between two syncs.

import type { LifetimeDay } from '../api/types.ts';
import type { SnapshotRow } from '../tracker/types.ts';
import { addDays } from './dates.ts';

export type PlaylistCount = Pick<SnapshotRow, 'playlistId' | 'season' | 'matchesPlayed'>;

export type LifetimeStat = 'goals' | 'saves' | 'assists' | 'shots' | 'wins' | 'mvps';

/**
 * Matches played in all playlists between two syncs, from the latest count of each playlist at
 * each of them. Null when a playlist of the later one is new, changed season, has no count or
 * went down, and when there is no playlist at all.
 */
export function matchesBetween(
  earlier: readonly PlaylistCount[],
  later: readonly PlaylistCount[],
): number | null {
  if (later.length === 0) return null;
  const before = new Map(earlier.map((p) => [p.playlistId, p]));
  let total = 0;
  for (const now of later) {
    const then = before.get(now.playlistId);
    if (!then || then.season !== now.season) return null;
    if (then.matchesPlayed === null || now.matchesPlayed === null) return null;
    const played = now.matchesPlayed - then.matchesPlayed;
    if (played < 0) return null;
    total += played;
  }
  return total;
}

/** A count per match with one decimal; null without a difference or without matches. */
export function perMatch(difference: number | null, matches: number | null): number | null {
  if (difference === null || difference < 0 || matches === null || matches <= 0) return null;
  return Math.round((difference / matches) * 10) / 10;
}

/** Matches after row `from` up to row `to`; null when any step is unknown or the range is empty. */
export function matchesOver(rows: readonly LifetimeDay[], from: number, to: number): number | null {
  if (to <= from) return null;
  let total = 0;
  for (const row of rows.slice(from + 1, to + 1)) {
    if (row.matchesSince === null) return null;
    total += row.matchesSince;
  }
  return total;
}

/** The per-match rate of one count between two rows. */
export function rateBetween(
  rows: readonly LifetimeDay[],
  from: number,
  to: number,
  stat: LifetimeStat,
): number | null {
  const then = rows[from]?.[stat] ?? null;
  const now = rows[to]?.[stat] ?? null;
  if (then === null || now === null) return null;
  return perMatch(now - then, matchesOver(rows, from, to));
}

export type Rate30 = {
  rate: number;
  /** The rate of the 30 days before; null without a sync that far back. */
  previous: number | null;
  direction: 'up' | 'down' | null;
};

/**
 * The rate of the last 30 days (from the last sync back to the last one at least 30 days older)
 * against the 30 days before that. `rows` are one per sync, oldest first.
 */
export function rate30(rows: readonly LifetimeDay[], stat: LifetimeStat): Rate30 | null {
  const last = rows.length - 1;
  const latest = rows[last];
  if (!latest) return null;
  const at = (daysBack: number) => {
    const limit = addDays(latest.localDate, -daysBack);
    return rows.findLastIndex((row) => row.localDate <= limit);
  };
  const b = at(30);
  if (b < 0) return null;
  const rate = rateBetween(rows, b, last, stat);
  if (rate === null) return null;
  const c = at(60);
  const previous = c < 0 ? null : rateBetween(rows, c, b, stat);
  const direction = previous === null || previous === rate ? null : rate > previous ? 'up' : 'down';
  return { rate, previous, direction };
}
