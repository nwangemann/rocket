import { describe, expect, it } from 'vitest';
import { series, WORKED } from './fixture.ts';
import { headline } from './headline.ts';

const none = { progress: null, winStreak: null };

const withStreak = (winStreak: number) => headline({ points: WORKED, progress: null, winStreak });

/** A new high, 73 up on a point older than 30 days. */
const RISING = series([
  ['2026-01-01', 945],
  ['2026-02-20', 1018],
]);

describe('headline', () => {
  it('names a new highest rating', () => {
    const points = series([
      ['2026-01-01', 1000],
      ['2026-01-02', 1018],
    ]);
    expect(headline({ points, ...none })).toEqual(['New highest rating: 1018.']);
  });

  it('does not call an equalled peak new', () => {
    const points = series([
      ['2026-01-01', 1018],
      ['2026-01-02', 1018],
    ]);
    expect(headline({ points, ...none })).toEqual([]);
  });

  it('gives the 30-day change, up or down', () => {
    expect(headline({ points: RISING, ...none })).toContain('Up 73 in 30 days.');
    const falling = series([
      ['2026-01-01', 1018],
      ['2026-02-20', 1010],
    ]);
    expect(headline({ points: falling, ...none })[0]).toBe('Down 8 in 30 days.');
  });

  it('says how far below the peak, and how long ago it was set', () => {
    expect(headline({ points: WORKED, ...none })).toEqual([
      '8 below your peak of 1018, set 6 days ago.',
    ]);
    const yesterday = series([
      ['2026-01-01', 1018],
      ['2026-01-02', 1010],
    ]);
    expect(headline({ points: yesterday, ...none })).toEqual([
      '8 below your peak of 1018, set 1 day ago.',
    ]);
  });

  it('gives the way to the next tier when it is known', () => {
    const progress = { percent: 95, nextTier: 'Champion I' };
    expect(headline({ points: WORKED, progress, winStreak: null })).toContain(
      '95% of the way to Champion I (estimated).',
    );
  });

  it('does not call the way to the next tier estimated when the floors are the ladder', () => {
    const progress = { percent: 2, nextTier: 'Champion II', estimated: false };
    expect(headline({ points: WORKED, progress, winStreak: null })).toContain(
      '2% of the way to Champion II.',
    );
  });

  it('mentions a streak from 3 either way', () => {
    expect(withStreak(3)).toContain('3 wins in a row.');
    expect(withStreak(-4)).toContain('4 losses in a row.');
    expect(withStreak(2)).toHaveLength(1);
    expect(withStreak(-2)).toHaveLength(1);
  });

  it('keeps the first three that apply, in order', () => {
    const progress = { percent: 50, nextTier: 'Champion I' };
    expect(headline({ points: RISING, progress, winStreak: 5 })).toEqual([
      'New highest rating: 1018.',
      'Up 73 in 30 days.',
      '50% of the way to Champion I (estimated).',
    ]);
  });

  it('says nothing from fewer than two points', () => {
    expect(headline({ points: [], ...none })).toEqual([]);
    const one = series([['2026-01-01', 1000]]);
    expect(headline({ points: one, progress: null, winStreak: 5 })).toEqual([]);
  });
});
