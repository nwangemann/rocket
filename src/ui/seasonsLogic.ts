// Rows of the seasons table and the lifetime tiles, as plain data.

import { seasonLabel } from '../core/tracker/constants.ts';
import type { LifetimeRow, SeasonResultRow } from '../core/tracker/types.ts';
import { rankText } from './tilesLogic.ts';

const DASH = '—';

const count = new Intl.NumberFormat('en-US');

export function formatCount(value: number | null): string {
  return value === null ? DASH : count.format(value);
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

export type LifetimeTile = { id: string; label: string; value: string };

/** Goals per shot as a percentage with one decimal, or a dash when there are no shots. */
export function goalRate(goals: number | null, shots: number | null): string {
  if (goals === null || shots === null || shots === 0) return DASH;
  return `${((goals / shots) * 100).toFixed(1)}%`;
}

export function lifetimeTiles(lifetime: LifetimeRow): LifetimeTile[] {
  return [
    { id: 'wins', label: 'Wins', value: formatCount(lifetime.wins) },
    { id: 'goals', label: 'Goals', value: formatCount(lifetime.goals) },
    { id: 'assists', label: 'Assists', value: formatCount(lifetime.assists) },
    { id: 'saves', label: 'Saves', value: formatCount(lifetime.saves) },
    { id: 'shots', label: 'Shots', value: formatCount(lifetime.shots) },
    { id: 'mvps', label: 'MVPs', value: formatCount(lifetime.mvps) },
    { id: 'rate', label: 'Goals per shot', value: goalRate(lifetime.goals, lifetime.shots) },
  ];
}
