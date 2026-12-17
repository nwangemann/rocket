// Time at rating: how many calendar days the rating spent in each 10-point band and each tier.

import { daysBetween } from './dates.ts';
import type { RatingPoint, TierFloor } from './types.ts';

/** A rating is not carried across a gap longer than this many days, as with the averages. */
export const MAX_CARRY_DAYS = 14;
/** Fewer counted days than this and there is nothing to draw. */
export const MIN_COUNTED_DAYS = 14;
export const BAND_WIDTH = 10;

export type BandDays = { band: number; days: number };
export type TierShare = { tierId: number; days: number; share: number };

export type TimeAtRating = {
  /** Days counted, over every band. */
  days: number;
  /** At least `MIN_COUNTED_DAYS` counted. */
  enough: boolean;
  /** One entry per band with days, ascending by band. */
  bands: BandDays[];
  /** Days per tier of the estimated floors, largest first; shares are whole and add up to 100. */
  tiers: TierShare[];
};

/** The band of a rating: floor(rating / 10) · 10. */
export const bandOf = (rating: number): number => Math.floor(rating / BAND_WIDTH) * BAND_WIDTH;

/** The highest tier whose estimated floor is at or below the rating; null below every floor. */
export function tierAt(rating: number, floors: readonly TierFloor[]): number | null {
  let tier: number | null = null;
  for (const floor of floors) {
    if (floor.rating <= rating && (tier === null || floor.tierId > tier)) tier = floor.tierId;
  }
  return tier;
}

/**
 * Each calendar day from the first point to the last counts at the rating of the latest point at
 * or before it. Across a gap of more than `MAX_CARRY_DAYS` only the point's own day counts.
 * `points` are the visible ones, in date order, one per day.
 */
export function timeAtRating(
  points: readonly RatingPoint[],
  floors: readonly TierFloor[],
): TimeAtRating {
  const byBand = new Map<number, number>();
  const byTier = new Map<number, number>();
  let total = 0;
  points.forEach((point, i) => {
    const next = points[i + 1];
    const span = next ? daysBetween(point.date, next.date) : 1;
    const days = span > MAX_CARRY_DAYS ? 1 : Math.max(span, 0);
    if (days === 0) return;
    total += days;
    const band = bandOf(point.rating);
    byBand.set(band, (byBand.get(band) ?? 0) + days);
    const tier = tierAt(point.rating, floors);
    if (tier !== null) byTier.set(tier, (byTier.get(tier) ?? 0) + days);
  });

  const bands = [...byBand]
    .map(([band, days]) => ({ band, days }))
    .toSorted((a, b) => a.band - b.band);
  const tiered = [...byTier]
    .map(([tierId, days]) => ({ tierId, days }))
    .toSorted((a, b) => b.days - a.days || b.tierId - a.tierId);
  return { days: total, enough: total >= MIN_COUNTED_DAYS, bands, tiers: wholeShares(tiered) };
}

/** Whole percentages that add up to 100: the largest remainders get the leftover points. */
function wholeShares(tiers: { tierId: number; days: number }[]): TierShare[] {
  const sum = tiers.reduce((n, t) => n + t.days, 0);
  if (sum === 0) return [];
  const exact = tiers.map((t) => (t.days * 100) / sum);
  const shares = exact.map(Math.floor);
  let left = 100 - shares.reduce((n, s) => n + s, 0);
  const order = exact
    .map((value, i) => ({ i, rest: value - Math.floor(value) }))
    .toSorted((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left === 0) break;
    shares[i] = (shares[i] ?? 0) + 1;
    left -= 1;
  }
  return tiers.map((t, i) => ({ ...t, share: shares[i] ?? 0 }));
}
