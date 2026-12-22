import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { bandOf, timeAtRating } from './timeAtRating.ts';
import type { RatingPoint } from './types.ts';

type Ranked = RatingPoint & { tierId: number | null };

/** The rank a rating had in this season: tier 14 from 980, tier 15 from 1010, tier 16 from 1030. */
const tierOf = (rating: number) =>
  rating >= 1030 ? 16 : rating >= 1010 ? 15 : rating >= 980 ? 14 : null;

/** One point every day from 2026-01-01 with these ratings. */
const daily = (ratings: number[]): Ranked[] =>
  ratings.map((rating, i) => ({ date: addDays('2026-01-01', i), rating, tierId: tierOf(rating) }));

describe('timeAtRating', () => {
  it('counts the worked series: band 1000 has 4 days and 1010 has 1', () => {
    const result = timeAtRating([
      { date: '2026-01-01', rating: 1000, tierId: 14 },
      { date: '2026-01-04', rating: 1012, tierId: 15 },
      // Still tier 15 at 1008: a day counts in the tier its point was ranked in.
      { date: '2026-01-05', rating: 1008, tierId: 15 },
    ]);
    expect(result.days).toBe(5);
    expect(result.bands).toEqual([
      { band: 1000, days: 4 },
      { band: 1010, days: 1 },
    ]);
    expect(result.tiers).toEqual([
      { tierId: 14, days: 3, share: 60 },
      { tierId: 15, days: 2, share: 40 },
    ]);
    expect(result.enough).toBe(false);
  });

  it('does not carry a rating across a gap of more than 14 days', () => {
    const result = timeAtRating([
      { date: '2026-01-01', rating: 1000 },
      { date: '2026-01-16', rating: 1020 },
      { date: '2026-01-30', rating: 1030 },
    ]);
    // 15 days to the second point: only 01-01 counts. 14 days to the third: carried.
    expect(result.bands).toEqual([
      { band: 1000, days: 1 },
      { band: 1020, days: 14 },
      { band: 1030, days: 1 },
    ]);
    expect(result.days).toBe(16);
    expect(result.enough).toBe(true);
  });

  it('needs 14 counted days', () => {
    expect(timeAtRating(daily(Array(13).fill(1000))).enough).toBe(false);
    expect(timeAtRating(daily(Array(14).fill(1000))).enough).toBe(true);
    expect(timeAtRating([])).toEqual({ days: 0, enough: false, bands: [], tiers: [] });
  });

  it('gives whole tier shares that add up to 100, largest first', () => {
    const result = timeAtRating(daily([1000, 1000, 1015, 1015, 1015, 970]));
    // Three days in tier 15, two in tier 14, one with no rank (left out of the shares).
    expect(result.tiers).toEqual([
      { tierId: 15, days: 3, share: 60 },
      { tierId: 14, days: 2, share: 40 },
    ]);
    const thirds = timeAtRating(daily([1000, 1015, 1030, 990, 1020, 1040]));
    expect(thirds.tiers.map((t) => t.share)).toEqual([34, 33, 33]);
  });
});

describe('bandOf', () => {
  it('rounds down to the band', () => {
    expect(bandOf(1009)).toBe(1000);
    expect(bandOf(1010)).toBe(1010);
  });
});
