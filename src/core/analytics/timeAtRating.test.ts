import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { bandOf, tierAt, timeAtRating } from './timeAtRating.ts';
import type { RatingPoint } from './types.ts';

const FLOORS = [
  { tierId: 14, rating: 980 },
  { tierId: 15, rating: 1010 },
];

/** One point every day from 2026-01-01 with these ratings. */
const daily = (ratings: number[]): RatingPoint[] =>
  ratings.map((rating, i) => ({ date: addDays('2026-01-01', i), rating }));

describe('timeAtRating', () => {
  it('counts the worked series: band 1000 has 4 days and 1010 has 1', () => {
    const result = timeAtRating(
      [
        { date: '2026-01-01', rating: 1000 },
        { date: '2026-01-04', rating: 1012 },
        { date: '2026-01-05', rating: 1008 },
      ],
      FLOORS,
    );
    expect(result.days).toBe(5);
    expect(result.bands).toEqual([
      { band: 1000, days: 4 },
      { band: 1010, days: 1 },
    ]);
    expect(result.tiers).toEqual([
      { tierId: 14, days: 4, share: 80 },
      { tierId: 15, days: 1, share: 20 },
    ]);
    expect(result.enough).toBe(false);
  });

  it('does not carry a rating across a gap of more than 14 days', () => {
    const result = timeAtRating(
      [
        { date: '2026-01-01', rating: 1000 },
        { date: '2026-01-16', rating: 1020 },
        { date: '2026-01-30', rating: 1030 },
      ],
      FLOORS,
    );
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
    expect(timeAtRating(daily(Array(13).fill(1000)), FLOORS).enough).toBe(false);
    expect(timeAtRating(daily(Array(14).fill(1000)), FLOORS).enough).toBe(true);
    expect(timeAtRating([], FLOORS)).toEqual({ days: 0, enough: false, bands: [], tiers: [] });
  });

  it('gives whole tier shares that add up to 100, largest first', () => {
    const result = timeAtRating(daily([1000, 1000, 1015, 1015, 1015, 970]), FLOORS);
    // Three days in tier 15, two in tier 14, one below every floor (left out of the shares).
    expect(result.tiers).toEqual([
      { tierId: 15, days: 3, share: 60 },
      { tierId: 14, days: 2, share: 40 },
    ]);
    const thirds = timeAtRating(daily([1000, 1015, 1030, 990, 1020, 1040]), [
      ...FLOORS,
      { tierId: 16, rating: 1030 },
    ]);
    expect(thirds.tiers.map((t) => t.share)).toEqual([34, 33, 33]);
  });
});

describe('bandOf and tierAt', () => {
  it('rounds down to the band and picks the highest floor at or below', () => {
    expect(bandOf(1009)).toBe(1000);
    expect(bandOf(1010)).toBe(1010);
    expect(tierAt(1010, FLOORS)).toBe(15);
    expect(tierAt(1009, FLOORS)).toBe(14);
    expect(tierAt(979, FLOORS)).toBeNull();
  });
});
