// Rows of the seasons table and the lifetime tiles, as plain data.

import { rate30, type LifetimeStat } from '../core/analytics/perMatch.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import type { LifetimeRow, SeasonResultRow } from '../core/tracker/types.ts';
import { rankText } from './tilesLogic.ts';

const DASH = '—';

const numbers = new Intl.NumberFormat('en-US');

export function formatCount(value: number | null): string {
  return value === null ? DASH : numbers.format(value);
}

export type SeasonRow = {
  season: number;
  label: string;
  rating: string;
  rank: string;
  tierId: number | null;
  divisionId: number | null;
  matches: string;
  peak: string;
};

/** The rows of one playlist, newest season first. Missing numbers show a dash. */
export function seasonRows(results: readonly SeasonResultRow[], playlistId: number): SeasonRow[] {
  return results
    .filter((r) => r.playlistId === playlistId)
    .toSorted((a, b) => b.season - a.season)
    .map((r) => ({
      season: r.season,
      label: seasonLabel(r.season),
      rating: r.rating === null ? DASH : String(r.rating),
      rank: r.tierId === null ? DASH : rankText(r.tierId, r.divisionId),
      tierId: r.tierId,
      divisionId: r.divisionId,
      matches: formatCount(r.matchesPlayed),
      peak: r.seasonPeak === null ? DASH : String(r.seasonPeak),
    }));
}

/**
 * For each row (newest first), the final rating minus the next older season's, or null when
 * either is missing or there is no older season.
 */
export function seasonChanges(rows: readonly SeasonRow[]): (number | null)[] {
  const value = (row: SeasonRow | undefined) => {
    const n = row ? Number(row.rating) : Number.NaN;
    return Number.isFinite(n) ? n : null;
  };
  return rows.map((row, i) => {
    const now = value(row);
    const before = value(rows[i + 1]);
    return now === null || before === null ? null : now - before;
  });
}

export type TileTrend = {
  /** The per-match rate of the last 30 days, one decimal. */
  rate: string;
  /** Against the 30 days before; null without that or when the two are equal. */
  direction: 'up' | 'down' | null;
  spoken: string;
};

export type LifetimeTile = { id: string; label: string; value: string; trend: TileTrend | null };

/** Goals per shot as a percentage with one decimal, or a dash when there are no shots. */
export function goalRate(goals: number | null, shots: number | null): string {
  if (goals === null || shots === null || shots === 0) return DASH;
  return `${((goals / shots) * 100).toFixed(1)}%`;
}

function tileTrend(rows: readonly LifetimeDay[], stat: LifetimeStat): TileTrend | null {
  const found = rate30(rows, stat);
  if (!found) return null;
  const rate = found.rate.toFixed(1);
  const against =
    found.previous === null
      ? ''
      : found.direction === null
        ? ', the same as in the 30 before'
        : `, ${found.direction} from ${found.previous.toFixed(1)} in the 30 before`;
  return {
    rate,
    direction: found.direction,
    spoken: `${rate} per counted match in the last 30 days${against}`,
  };
}

/** `rows` are the lifetime counts of every sync, for the rates under the totals. */
export function lifetimeTiles(
  lifetime: LifetimeRow,
  rows: readonly LifetimeDay[] = [],
): LifetimeTile[] {
  const count = (id: LifetimeStat, label: string): LifetimeTile => ({
    id,
    label,
    value: formatCount(lifetime[id]),
    trend: tileTrend(rows, id),
  });
  return [
    count('wins', 'Wins'),
    count('goals', 'Goals'),
    count('assists', 'Assists'),
    count('saves', 'Saves'),
    count('shots', 'Shots'),
    count('mvps', 'MVPs'),
    {
      id: 'rate',
      label: 'Goals per shot',
      value: goalRate(lifetime.goals, lifetime.shots),
      trend: null,
    },
  ];
}
