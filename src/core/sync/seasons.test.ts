import { describe, expect, it } from 'vitest';
import { SEASON_RETRY_DAYS, failedSeasons, seasonsToAsk } from './seasons.ts';

const now = new Date('2026-12-17T18:00:00.000Z');

describe('failedSeasons', () => {
  it('reads the season numbers from a sync failed list', () => {
    expect(failedSeasons(['history', 'season 17', '2v2 distribution', 'season 38'])).toEqual([
      17, 38,
    ]);
    expect(failedSeasons([])).toEqual([]);
  });
});

describe('seasonsToAsk', () => {
  it('asks for every past season not stored', () => {
    expect(seasonsToAsk(5, new Set([2]), [], now)).toEqual([1, 3, 4]);
  });

  it('skips a season that failed within the retry window', () => {
    const failures = [
      { season: 3, at: '2026-12-17T17:00:00.000Z' },
      { season: 4, at: '2026-12-10T18:00:00.001Z' },
    ];
    expect(seasonsToAsk(5, new Set(), failures, now)).toEqual([1, 2]);
  });

  it('asks again once the last failure is the retry window old', () => {
    expect(SEASON_RETRY_DAYS).toBe(7);
    const failures = [
      { season: 3, at: '2026-12-10T18:00:00.000Z' },
      { season: 4, at: '2026-12-01T00:00:00.000Z' },
    ];
    expect(seasonsToAsk(5, new Set(), failures, now)).toEqual([1, 2, 3, 4]);
  });

  it('goes by the latest failure of a season', () => {
    const failures = [
      { season: 3, at: '2026-11-01T00:00:00.000Z' },
      { season: 3, at: '2026-12-16T00:00:00.000Z' },
    ];
    expect(seasonsToAsk(4, new Set(), failures, now)).toEqual([1, 2]);
  });

  it('never asks for a stored season, even one that also failed', () => {
    const failures = [{ season: 2, at: '2026-01-01T00:00:00.000Z' }];
    expect(seasonsToAsk(4, new Set([2]), failures, now)).toEqual([1, 3]);
  });
});
