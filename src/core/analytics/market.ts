// Market-style readings of one playlist's series: momentum, volatility, and the ratings where
// the player has spent the most days below and above the current one.

import { addDays } from './dates.ts';
import { bandOf, timeAtRating, BAND_WIDTH } from './timeAtRating.ts';
import type { DailyChange, RatingPoint } from './types.ts';

export const RSI_PERIOD = 14;
/** At or above this the run-up is stretched; at or below `RSI_LOW` the slide is. */
export const RSI_HIGH = 70;
export const RSI_LOW = 30;
export const VOLATILITY_DAYS = 30;
/** Recent changes needed before a swing is stated. */
export const VOLATILITY_MIN = 5;

/**
 * Wilder's relative strength index over the changes between active days, 0 to 100: the share of
 * recent movement that was upward. Null with fewer than `period` changes; 50 when nothing moved.
 */
export function rsi(changes: readonly number[], period: number = RSI_PERIOD): number | null {
  if (changes.length < period) return null;
  let gain = 0;
  let loss = 0;
  for (const change of changes.slice(0, period)) {
    if (change > 0) gain += change;
    else loss -= change;
  }
  gain /= period;
  loss /= period;
  for (const change of changes.slice(period)) {
    gain = (gain * (period - 1) + Math.max(0, change)) / period;
    loss = (loss * (period - 1) + Math.max(0, -change)) / period;
  }
  if (gain + loss === 0) return 50;
  return (100 * gain) / (gain + loss);
}

export type Volatility = {
  /** The mean size of a change over the last `VOLATILITY_DAYS` days, and over the whole series. */
  recent: number;
  longRun: number;
};

const meanSize = (changes: readonly DailyChange[]) =>
  changes.reduce((sum, c) => sum + Math.abs(c.change), 0) / changes.length;

/** Null with fewer than `VOLATILITY_MIN` changes in the recent days. */
export function volatility(changes: readonly DailyChange[], asOf: string): Volatility | null {
  const after = addDays(asOf, -VOLATILITY_DAYS);
  const recent = changes.filter((c) => c.date > after && c.date <= asOf);
  if (recent.length < VOLATILITY_MIN) return null;
  return { recent: meanSize(recent), longRun: meanSize(changes) };
}

export type Level = { from: number; to: number; days: number };

/**
 * Support and resistance: the 10-point band with the most days below the current rating's band,
 * and the one with the most above it. Equal bands go to the one nearer the current rating.
 */
export function levels(points: readonly RatingPoint[]): {
  support: Level | null;
  resistance: Level | null;
} {
  const last = points.at(-1);
  if (!last) return { support: null, resistance: null };
  const here = bandOf(last.rating);
  const { bands } = timeAtRating(points, []);
  const pick = (side: readonly { band: number; days: number }[]) => {
    const best = side.toSorted(
      (a, b) => b.days - a.days || Math.abs(a.band - here) - Math.abs(b.band - here),
    )[0];
    return best ? { from: best.band, to: best.band + BAND_WIDTH - 1, days: best.days } : null;
  };
  return {
    support: pick(bands.filter((b) => b.band < here)),
    resistance: pick(bands.filter((b) => b.band > here)),
  };
}
