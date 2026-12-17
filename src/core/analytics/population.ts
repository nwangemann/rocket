// Where the player stands in a playlist's population: the share of players below their tier and
// division in the latest distribution, and where they sat at earlier syncs with a distribution.

import type { DistributionRow } from '../tracker/types.ts';

/** One sync of a playlist that brought a distribution, with the player's place at that sync. */
export type PopulationSync = {
  syncId: number;
  localDate: string;
  /** In ladder order. */
  rows: DistributionRow[];
  /** The player's tier and division at this sync; null when the snapshot gave none. */
  tierId: number | null;
  divisionId: number | null;
  /** Tracker's own percentile at this sync. */
  percentile: number | null;
};

/** The player's place at one sync. */
export type PopulationPlace = {
  localDate: string;
  tierId: number;
  division: number;
  /** Percent of players below this tier and division, one decimal; null for an empty distribution. */
  shareBelow: number | null;
};

export type Population = {
  playlistId: number;
  /** The latest distribution. */
  localDate: string;
  rows: DistributionRow[];
  total: number;
  /** The player's place in the latest distribution; null when that sync gave no rank. */
  marker: PopulationPlace | null;
  percentile: number | null;
  /** Earlier syncs with a distribution and a rank, oldest first. */
  trail: PopulationPlace[];
};

/** Tiers and divisions as one ordered scale: tier × 4 + division. */
export function ladderIndex(tierId: number, division: number): number {
  return tierId * 4 + division;
}

/**
 * Percent of players in a tier and division below the given one, rounded to one decimal; null
 * when the distribution holds no players.
 */
export function shareBelow(
  rows: readonly DistributionRow[],
  tierId: number,
  division: number,
): number | null {
  const at = ladderIndex(tierId, division);
  let total = 0;
  let below = 0;
  for (const row of rows) {
    total += row.players;
    if (ladderIndex(row.tierId, row.division) < at) below += row.players;
  }
  return total === 0 ? null : Math.round((below / total) * 1000) / 10;
}

function placeAt(sync: PopulationSync): PopulationPlace | null {
  if (sync.tierId === null || sync.divisionId === null) return null;
  return {
    localDate: sync.localDate,
    tierId: sync.tierId,
    division: sync.divisionId,
    shareBelow: shareBelow(sync.rows, sync.tierId, sync.divisionId),
  };
}

/**
 * The population view of one playlist from its syncs with a distribution, oldest first: the
 * latest curve with the player's place in it, and their earlier places. Null without a sync
 * that brought rows.
 */
export function population(
  playlistId: number,
  syncs: readonly PopulationSync[],
): Population | null {
  const withRows = syncs.filter((s) => s.rows.length > 0);
  const latest = withRows.at(-1);
  if (!latest) return null;
  const trail: PopulationPlace[] = [];
  for (const sync of withRows.slice(0, -1)) {
    const place = placeAt(sync);
    if (place) trail.push(place);
  }
  return {
    playlistId,
    localDate: latest.localDate,
    rows: latest.rows,
    total: latest.rows.reduce((sum, row) => sum + row.players, 0),
    marker: placeAt(latest),
    percentile: latest.percentile,
    trail,
  };
}
