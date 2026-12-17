// Wins and losses between two sync points of one playlist: counted from stored match results,
// read from the lifetime wins on a clean interval, or estimated from the rating change with a
// step per match calibrated from the player's own intervals.

import type { PlaylistCount } from './perMatch.ts';

/** The step per match used when too few intervals calibrate one. */
export const DEFAULT_STEP = 9;
/** Samples needed before a calibrated step is trusted. */
const MIN_SAMPLES = 5;

/** Two consecutive sync points of one playlist. */
export type Interval = {
  playlistId: number;
  /** The later sync point's date. */
  date: string;
  season: number | null;
  /** The season match counts at the two points, to look up stored match results. */
  fromCount: number | null;
  toCount: number | null;
  /** Matches between the points (`dailyMatches`); null when unknown. */
  matches: number | null;
  /** Rating change between the points. */
  change: number;
  /** The lifetime wins when the interval is clean (`cleanWins`), else null. */
  cleanWins: number | null;
};

export type StoredMatch = {
  playlistId: number;
  season: number;
  seasonCount: number;
  result: 'win' | 'loss' | null;
};

export type ResultSource = 'matches' | 'lifetime' | 'estimated' | 'none';

export type IntervalResult = {
  wins: number;
  losses: number;
  source: ResultSource;
  /** Matches whose result is known rather than estimated. */
  known: number;
};

export type Step = {
  step: number;
  basis: 'results' | 'one-match' | 'default';
  samples: number;
};

/**
 * The wins of a clean interval between two syncs: exactly one playlist's count rose, every other
 * one is unchanged and known, all in the same season, and the lifetime wins difference lies
 * between 0 and the matches played. Null otherwise.
 */
export function cleanWins(
  earlier: readonly PlaylistCount[],
  later: readonly PlaylistCount[],
  winsDifference: number | null,
): { playlistId: number; matches: number; wins: number } | null {
  if (winsDifference === null || earlier.length !== later.length) return null;
  const before = new Map(earlier.map((p) => [p.playlistId, p]));
  let moved: { playlistId: number; matches: number } | null = null;
  for (const now of later) {
    const then = before.get(now.playlistId);
    if (!then || then.season !== now.season) return null;
    if (then.matchesPlayed === null || now.matchesPlayed === null) return null;
    const played = now.matchesPlayed - then.matchesPlayed;
    if (played < 0) return null;
    if (played === 0) continue;
    if (moved) return null;
    moved = { playlistId: now.playlistId, matches: played };
  }
  if (!moved || winsDifference < 0 || winsDifference > moved.matches) return null;
  return { ...moved, wins: winsDifference };
}

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/**
 * The step per match: the median of d / (2w − n) over intervals with known wins (2w ≠ n, positive
 * values only), else the median size of one-match changes, else `DEFAULT_STEP`. Each needs at
 * least five samples.
 */
export function stepOf(
  intervals: readonly { matches: number | null; change: number; wins: number | null }[],
): Step {
  const fromResults: number[] = [];
  const oneMatch: number[] = [];
  for (const { matches, change, wins } of intervals) {
    if (matches === null || matches <= 0) continue;
    if (wins !== null && 2 * wins !== matches) {
      const step = change / (2 * wins - matches);
      if (step > 0) fromResults.push(step);
    }
    if (matches === 1 && change !== 0) oneMatch.push(Math.abs(change));
  }
  if (fromResults.length >= MIN_SAMPLES)
    return { step: median(fromResults), basis: 'results', samples: fromResults.length };
  if (oneMatch.length >= MIN_SAMPLES)
    return { step: median(oneMatch), basis: 'one-match', samples: oneMatch.length };
  return { step: DEFAULT_STEP, basis: 'default', samples: 0 };
}

/** Wins out of `matches` for a rating change, with the step: round((n + d / k) / 2) in 0..n. */
function estimateWins(matches: number, change: number, step: number): number {
  return Math.min(matches, Math.max(0, Math.round((matches + change / step) / 2)));
}

/** The stored results of the interval's matches, by season count. */
function knownResults(interval: Interval, matches: readonly StoredMatch[]): StoredMatch[] {
  const { fromCount, toCount, season, playlistId } = interval;
  if (fromCount === null || toCount === null || season === null) return [];
  return matches.filter(
    (m) =>
      m.playlistId === playlistId &&
      m.season === season &&
      m.seasonCount > fromCount &&
      m.seasonCount <= toCount &&
      m.result !== null,
  );
}

/**
 * The wins and losses of one interval, by the first rule that applies: match results covering
 * every match, the lifetime wins of a clean interval, match results covering some with the rest
 * estimated from the residual change, or an estimate. Null when the matches are unknown.
 */
export function intervalResult(
  interval: Interval,
  matches: readonly StoredMatch[],
  step: number,
): IntervalResult | null {
  const n = interval.matches;
  if (n === null) return null;
  if (n === 0) return { wins: 0, losses: 0, source: 'none', known: 0 };
  const known = knownResults(interval, matches);
  const knownWins = known.filter((m) => m.result === 'win').length;
  const m = known.length;
  if (m >= n) return { wins: knownWins, losses: m - knownWins, source: 'matches', known: m };
  if (interval.cleanWins !== null)
    return {
      wins: interval.cleanWins,
      losses: n - interval.cleanWins,
      source: 'lifetime',
      known: n,
    };
  const residual = interval.change - step * (2 * knownWins - m);
  const wins = knownWins + estimateWins(n - m, residual, step);
  return { wins, losses: n - wins, source: 'estimated', known: m };
}

/** Wins known exactly (full match coverage or a clean interval), for calibrating the step. */
function exactWins(interval: Interval, matches: readonly StoredMatch[]): number | null {
  const n = interval.matches;
  if (n === null || n <= 0) return null;
  const known = knownResults(interval, matches);
  if (known.length >= n) return known.filter((m) => m.result === 'win').length;
  return interval.cleanWins;
}

/** Results for every interval (same order), with the step calibrated per playlist. */
export function resultsFor(
  intervals: readonly Interval[],
  matches: readonly StoredMatch[],
): { results: (IntervalResult | null)[]; steps: Map<number, Step> } {
  const steps = new Map<number, Step>();
  for (const playlistId of new Set(intervals.map((i) => i.playlistId))) {
    const own = intervals.filter((i) => i.playlistId === playlistId);
    steps.set(
      playlistId,
      stepOf(
        own.map((i) => ({ matches: i.matches, change: i.change, wins: exactWins(i, matches) })),
      ),
    );
  }
  const results = intervals.map((i) =>
    intervalResult(i, matches, steps.get(i.playlistId)?.step ?? DEFAULT_STEP),
  );
  return { results, steps };
}
