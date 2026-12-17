// The playstyle profile: per-match rates of the lifetime stats, read only from clean intervals
// (days when one ranked playlist alone was played), since lifetime totals cover every mode.

import { addDays } from './dates.ts';

export const PLAYSTYLE_STATS = ['goals', 'assists', 'saves', 'shots', 'mvps'] as const;
export type PlaystyleStat = (typeof PLAYSTYLE_STATS)[number];

/** The radar's axes: the five per-match rates and shooting % (goals over shots). */
export const PLAYSTYLE_AXES = [...PLAYSTYLE_STATS, 'shooting'] as const;
export type PlaystyleAxis = (typeof PLAYSTYLE_AXES)[number];

/** Two consecutive syncs between which exactly one playlist's matches moved (see `cleanWins`). */
export type CleanInterval = {
  /** The later sync's local date. */
  date: string;
  playlistId: number;
  /** Matches played, more than 0. */
  matches: number;
  /** That playlist's rating change. */
  change: number;
  /** Lifetime differences over the interval; null where either sync lacks the stat. */
  counts: Record<PlaystyleStat, number | null>;
};

/** Minimum clean intervals before the panel shows anything. */
export const PLAYSTYLE_MIN = 20;
/** Minimum recent intervals before the radar compares recent with long-run. */
export const PLAYSTYLE_RECENT_MIN = 5;
/** Minimum intervals on each side of a median split. */
export const SPLIT_MIN = 10;
/** Days back from the latest date that count as recent. */
export const RECENT_DAYS = 30;

export type Rates = {
  /** Clean intervals counted. */
  intervals: number;
  /** Per match, or for shooting a share 0..1; null when no interval has the stat. */
  rates: Record<PlaystyleAxis, number | null>;
  /** Rating change per match over all the intervals; null with none. */
  change: number | null;
};

/** Sum over sum per stat, over the intervals where that stat's difference is known. */
export function ratesOf(intervals: readonly CleanInterval[]): Rates {
  const rates = {} as Record<PlaystyleAxis, number | null>;
  for (const stat of PLAYSTYLE_STATS) {
    let total = 0;
    let matches = 0;
    for (const i of intervals) {
      const count = i.counts[stat];
      if (count === null) continue;
      total += count;
      matches += i.matches;
    }
    rates[stat] = matches > 0 ? total / matches : null;
  }
  let goals = 0;
  let shots = 0;
  for (const i of intervals) {
    if (i.counts.goals === null || i.counts.shots === null) continue;
    goals += i.counts.goals;
    shots += i.counts.shots;
  }
  rates.shooting = shots > 0 ? goals / shots : null;
  return { intervals: intervals.length, rates, change: changePerMatch(intervals) };
}

/** Σ rating change over Σ matches; null with no matches. */
export function changePerMatch(intervals: readonly CleanInterval[]): number | null {
  let change = 0;
  let matches = 0;
  for (const i of intervals) {
    change += i.change;
    matches += i.matches;
  }
  return matches > 0 ? change / matches : null;
}

/** The intervals ending within the `RECENT_DAYS` days up to and including `asOf`. */
export function recentOf(intervals: readonly CleanInterval[], asOf: string): CleanInterval[] {
  const after = addDays(asOf, -RECENT_DAYS);
  return intervals.filter((i) => i.date > after && i.date <= asOf);
}

export type RadarAxis = {
  axis: PlaystyleAxis;
  longRun: number;
  recent: number | null;
  /** Recent over long-run, clamped to 0..2; null when recent is not compared. */
  ratio: number | null;
};

/** One axis per stat with a long-run above 0; the ratio only when `compare` is set. */
export function radar(longRun: Rates, recent: Rates, compare: boolean): RadarAxis[] {
  const axes: RadarAxis[] = [];
  for (const axis of PLAYSTYLE_AXES) {
    const base = longRun.rates[axis];
    if (base === null || base <= 0) continue;
    const now = compare ? recent.rates[axis] : null;
    axes.push({
      axis,
      longRun: base,
      recent: now,
      ratio: now === null ? null : Math.min(2, Math.max(0, now / base)),
    });
  }
  return axes;
}

export type SplitSide = { intervals: number; change: number | null };

export type MedianSplit = {
  stat: PlaystyleStat;
  /** The median of the per-interval rate. */
  median: number;
  above: SplitSide;
  atOrBelow: SplitSide;
};

function median(values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

/**
 * "When X is high": the intervals split at the median of the stat's per-match rate, with the
 * rating change per match (Σ change over Σ matches) on each side. Null when either side has
 * fewer than `SPLIT_MIN` intervals.
 */
export function medianSplit(
  intervals: readonly CleanInterval[],
  stat: PlaystyleStat,
): MedianSplit | null {
  const rated = intervals.flatMap((i) => {
    const count = i.counts[stat];
    return count === null ? [] : [{ interval: i, rate: count / i.matches }];
  });
  if (rated.length === 0) return null;
  const middle = median(rated.map((r) => r.rate));
  const above = rated.filter((r) => r.rate > middle).map((r) => r.interval);
  const atOrBelow = rated.filter((r) => r.rate <= middle).map((r) => r.interval);
  if (above.length < SPLIT_MIN || atOrBelow.length < SPLIT_MIN) return null;
  return {
    stat,
    median: middle,
    above: { intervals: above.length, change: changePerMatch(above) },
    atOrBelow: { intervals: atOrBelow.length, change: changePerMatch(atOrBelow) },
  };
}

export type TrendPoint = { date: string; value: number };

/**
 * Each axis's rate over the `RECENT_DAYS` days up to every date with a clean interval, a point
 * only where the window holds at least `PLAYSTYLE_RECENT_MIN` intervals and the rate is known.
 */
export function trends(intervals: readonly CleanInterval[]): Record<PlaystyleAxis, TrendPoint[]> {
  const lines = Object.fromEntries(PLAYSTYLE_AXES.map((axis) => [axis, []])) as unknown as Record<
    PlaystyleAxis,
    TrendPoint[]
  >;
  const dates = [...new Set(intervals.map((i) => i.date))].toSorted();
  for (const date of dates) {
    const window = recentOf(intervals, date);
    if (window.length < PLAYSTYLE_RECENT_MIN) continue;
    const { rates } = ratesOf(window);
    for (const axis of PLAYSTYLE_AXES) {
      const value = rates[axis];
      if (value !== null) lines[axis].push({ date, value });
    }
  }
  return lines;
}

export type Playstyle = {
  /** Clean intervals in all. */
  intervals: number;
  /** False below `PLAYSTYLE_MIN`: the panel shows only how many there are. */
  enough: boolean;
  longRun: Rates;
  recent: Rates;
  /** False below `PLAYSTYLE_RECENT_MIN` recent intervals: the radar shows the long-run alone. */
  compared: boolean;
  radar: RadarAxis[];
  splits: MedianSplit[];
  /** The 30-day rolling rate of each axis (see `trends`). */
  trends: Record<PlaystyleAxis, TrendPoint[]>;
};

/** The whole profile from the clean intervals, as of the latest sync date. */
export function playstyle(intervals: readonly CleanInterval[], asOf: string): Playstyle {
  const longRun = ratesOf(intervals);
  const recent = ratesOf(recentOf(intervals, asOf));
  const compared = recent.intervals >= PLAYSTYLE_RECENT_MIN;
  return {
    intervals: intervals.length,
    enough: intervals.length >= PLAYSTYLE_MIN,
    longRun,
    recent,
    compared,
    radar: radar(longRun, recent, compared),
    splits: PLAYSTYLE_STATS.flatMap((stat) => {
      const split = medianSplit(intervals, stat);
      return split ? [split] : [];
    }),
    trends: trends(intervals),
  };
}
