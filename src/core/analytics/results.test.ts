import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STEP,
  cleanWins,
  intervalResult,
  resultsFor,
  stepOf,
  type Interval,
  type StoredMatch,
} from './results.ts';

const playlist = (
  playlistId: number,
  matchesPlayed: number | null,
  season: number | null = 39,
) => ({ playlistId, season, matchesPlayed });

const interval = (matches: number | null, change: number, extra: Partial<Interval> = {}) => ({
  playlistId: 13,
  date: '2026-12-10',
  season: 39,
  fromCount: 10,
  toCount: matches === null ? null : 10 + matches,
  matches,
  change,
  cleanWins: null,
  ...extra,
});

/** Matches of playlist 13 in season 39, counts from `from + 1`, in the given order. */
const stored = (from: number, results: ('win' | 'loss' | null)[]): StoredMatch[] =>
  results.map((result, i) => ({ playlistId: 13, season: 39, seasonCount: from + 1 + i, result }));

describe('cleanWins', () => {
  const earlier = [playlist(13, 10), playlist(11, 5)];

  it('is the lifetime wins when only one playlist moved', () => {
    expect(cleanWins(earlier, [playlist(13, 15), playlist(11, 5)], 4)).toEqual({
      playlistId: 13,
      matches: 5,
      wins: 4,
    });
  });

  it('allows no wins and all wins', () => {
    const later = [playlist(13, 15), playlist(11, 5)];
    expect(cleanWins(earlier, later, 0)?.wins).toBe(0);
    expect(cleanWins(earlier, later, 5)?.wins).toBe(5);
  });

  it('is null when two playlists moved or none did', () => {
    expect(cleanWins(earlier, [playlist(13, 15), playlist(11, 6)], 4)).toBeNull();
    expect(cleanWins(earlier, earlier, 0)).toBeNull();
  });

  it('is null when the wins are unknown, negative or more than the matches', () => {
    const later = [playlist(13, 15), playlist(11, 5)];
    expect(cleanWins(earlier, later, null)).toBeNull();
    expect(cleanWins(earlier, later, -1)).toBeNull();
    expect(cleanWins(earlier, later, 6)).toBeNull();
  });

  it('is null when any count is unknown, new, went down or changed season', () => {
    expect(cleanWins(earlier, [playlist(13, 15), playlist(11, null)], 4)).toBeNull();
    expect(cleanWins(earlier, [playlist(13, 15), playlist(11, 5), playlist(10, 3)], 2)).toBeNull();
    expect(cleanWins(earlier, [playlist(13, 15), playlist(11, 4)], 4)).toBeNull();
    expect(cleanWins(earlier, [playlist(13, 2, 40), playlist(11, 5)], 1)).toBeNull();
    expect(cleanWins(earlier, [playlist(13, 15)], 4)).toBeNull();
  });
});

describe('stepOf', () => {
  it('is the median of d / (2w - n) over intervals with known wins (the worked numbers)', () => {
    const known = [
      { matches: 5, change: 27, wins: 4 }, // 9
      { matches: 4, change: -14, wins: 1 }, // 7
      { matches: 2, change: 16, wins: 2 }, // 8
      { matches: 3, change: 30, wins: 3 }, // 10
      { matches: 1, change: 9, wins: 1 }, // 9
    ];
    expect(stepOf(known)).toEqual({ step: 9, basis: 'results', samples: 5 });
  });

  it('takes the middle two of an even count, and skips even splits and odd signs', () => {
    const known = [
      { matches: 5, change: 27, wins: 4 }, // 9
      { matches: 4, change: -14, wins: 1 }, // 7
      { matches: 2, change: 16, wins: 2 }, // 8
      { matches: 3, change: 30, wins: 3 }, // 10
      { matches: 1, change: 9, wins: 1 }, // 9
      { matches: 2, change: 6, wins: 0 }, // 6 / -2 is negative: skipped
      { matches: 4, change: 3, wins: 2 }, // 2w = n: skipped
      { matches: 2, change: 22, wins: 2 }, // 11
    ];
    expect(stepOf(known)).toEqual({ step: 9, basis: 'results', samples: 6 });
  });

  it('falls back to the median size of one-match changes', () => {
    const oneMatch = [8, -9, 7, -9, 10].map((change) => ({ matches: 1, change, wins: null }));
    expect(stepOf(oneMatch)).toEqual({ step: 9, basis: 'one-match', samples: 5 });
  });

  it('falls back to the default with fewer than five of either', () => {
    const few = [
      { matches: 5, change: 27, wins: 4 },
      { matches: 1, change: 8, wins: null },
    ];
    expect(stepOf(few)).toEqual({ step: DEFAULT_STEP, basis: 'default', samples: 0 });
    expect(DEFAULT_STEP).toBe(9);
  });
});

describe('intervalResult', () => {
  const step = 9;

  it('estimates from the change (the worked numbers)', () => {
    expect(intervalResult(interval(6, 18), [], step)).toEqual({
      wins: 4,
      losses: 2,
      source: 'estimated',
      known: 0,
    });
    expect(intervalResult(interval(5, 3), [], step)).toMatchObject({ wins: 3, losses: 2 });
    expect(intervalResult(interval(3, -40), [], step)).toMatchObject({ wins: 0, losses: 3 });
    expect(intervalResult(interval(2, 60), [], step)).toMatchObject({ wins: 2, losses: 0 });
  });

  it('counts the match results when they cover every match', () => {
    const matches = stored(10, ['win', 'loss', 'win']);
    expect(intervalResult(interval(3, -40), matches, step)).toEqual({
      wins: 2,
      losses: 1,
      source: 'matches',
      known: 3,
    });
  });

  it('reads only the matches of the interval, playlist and season', () => {
    const matches = [
      ...stored(10, ['win', 'win']),
      { playlistId: 13, season: 39, seasonCount: 10, result: 'loss' as const },
      { playlistId: 13, season: 39, seasonCount: 13, result: 'loss' as const },
      { playlistId: 11, season: 39, seasonCount: 11, result: 'loss' as const },
      { playlistId: 13, season: 38, seasonCount: 11, result: 'loss' as const },
    ];
    expect(intervalResult(interval(2, 0), matches, step)).toMatchObject({
      wins: 2,
      losses: 0,
      source: 'matches',
    });
  });

  it('uses the lifetime wins of a clean interval', () => {
    expect(intervalResult(interval(5, -20, { cleanWins: 4 }), [], step)).toEqual({
      wins: 4,
      losses: 1,
      source: 'lifetime',
      known: 5,
    });
  });

  it('prefers the match results to the lifetime wins', () => {
    const matches = stored(10, ['loss', 'loss']);
    expect(intervalResult(interval(2, -16, { cleanWins: 2 }), matches, step)).toMatchObject({
      wins: 0,
      source: 'matches',
    });
  });

  it('estimates the rest of a partly covered interval from the residual (the worked numbers)', () => {
    const matches = stored(10, ['win', 'win']);
    expect(intervalResult(interval(6, 18), matches, step)).toEqual({
      wins: 4,
      losses: 2,
      source: 'estimated',
      known: 2,
    });
  });

  it('counts a match with no result as not known', () => {
    const matches = stored(10, ['win', null]);
    expect(intervalResult(interval(2, 0), matches, step)).toEqual({
      wins: 1,
      losses: 1,
      source: 'estimated',
      known: 1,
    });
  });

  it('gives no matches for n = 0 and nothing for an unknown n', () => {
    expect(intervalResult(interval(0, 0), [], step)).toEqual({
      wins: 0,
      losses: 0,
      source: 'none',
      known: 0,
    });
    expect(intervalResult(interval(null, 12), [], step)).toBeNull();
  });

  it('estimates without counts to look the matches up by', () => {
    const matches = stored(10, ['loss', 'loss']);
    expect(intervalResult(interval(2, 18, { fromCount: null }), matches, step)).toMatchObject({
      wins: 2,
      source: 'estimated',
      known: 0,
    });
  });
});

describe('resultsFor', () => {
  it('calibrates the step per playlist from its known intervals, then resolves each', () => {
    // Five clean intervals of 3v3 at 7 points a match, then one to estimate.
    const clean = [
      interval(1, 7, { cleanWins: 1 }),
      interval(1, -7, { cleanWins: 0 }),
      interval(3, 7, { cleanWins: 2 }),
      interval(3, -7, { cleanWins: 1 }),
      interval(5, 21, { cleanWins: 4 }),
    ];
    const open = interval(4, 28);
    const other = interval(4, 18, { playlistId: 11 });
    const { results, steps } = resultsFor([...clean, open, other], []);
    expect(steps.get(13)).toEqual({ step: 7, basis: 'results', samples: 5 });
    expect(steps.get(11)).toEqual({ step: 9, basis: 'default', samples: 0 });
    expect(results.at(-2)).toMatchObject({ wins: 4, losses: 0, source: 'estimated' });
    expect(results.at(-1)).toMatchObject({ wins: 3, losses: 1, source: 'estimated' });
    expect(results.slice(0, 5).map((r) => r?.source)).toEqual(Array(5).fill('lifetime'));
  });

  it('counts fully covered intervals as known for the step, not partly covered ones', () => {
    const intervals = [10, 13, 16, 19, 22].map((from) =>
      interval(3, 24, { fromCount: from, toCount: from + 3 }),
    );
    const matches = [10, 13, 16, 19].flatMap((from) => stored(from, ['win', 'win', 'loss']));
    // The fifth is partly covered (two of three) and must not count.
    matches.push(...stored(22, ['win', 'win']));
    expect(resultsFor(intervals, matches).steps.get(13)).toMatchObject({ basis: 'default' });
    matches.push({ playlistId: 13, season: 39, seasonCount: 25, result: 'loss' });
    expect(resultsFor(intervals, matches).steps.get(13)).toEqual({
      step: 24,
      basis: 'results',
      samples: 5,
    });
  });
});
