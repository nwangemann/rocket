import { describe, expect, it } from 'vitest';
import { addDays } from '../core/analytics/dates.ts';
import { moodOf } from './lights.ts';

const series = (ratings: readonly number[]) =>
  ratings.map((rating, i) => ({ date: addDays('2026-01-05', i), rating }));

describe('moodOf', () => {
  it('is up or down by the change over the last 7 days, and nothing when level or empty', () => {
    expect(moodOf([])).toBeNull();
    expect(moodOf(series([1000]))).toBeNull();
    expect(moodOf(series([1000, 1010]))).toBe('up');
    expect(moodOf(series([1000, 990]))).toBe('down');
    // Only the last 7 days count: a fall of 50 before them does not.
    expect(moodOf(series([1050, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1005]))).toBe('up');
    expect(moodOf(series([900, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]))).toBeNull();
  });
});
