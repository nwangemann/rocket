import { describe, expect, it } from 'vitest';
import type { SeasonResultRow } from '../core/tracker/types.ts';
import { CAREER, careerArc, currentSeason } from './careerLogic.ts';

const result = (changes: Partial<SeasonResultRow>): SeasonResultRow => ({
  season: 30,
  playlistId: 13,
  rating: 1000,
  tierId: 15,
  divisionId: 1,
  matchesPlayed: 200,
  seasonPeak: 1050,
  ...changes,
});

describe('careerArc', () => {
  it('lays the seasons out oldest first, for one playlist', () => {
    const arc = careerArc(
      [
        result({ season: 31, rating: 1100, seasonPeak: 1100 }),
        result({ season: 30, rating: 900, seasonPeak: 900, matchesPlayed: 400 }),
        result({ season: 32, playlistId: 11 }),
      ],
      13,
      null,
    );
    expect(arc?.points.map((p) => p.season)).toEqual([30, 31]);
    const [first, last] = arc?.points ?? [];
    expect(first?.x).toBeLessThan(last?.x ?? 0);
    // Higher ratings are higher up, more matches make a taller bar.
    expect(first?.y).toBeGreaterThan(last?.y ?? 0);
    expect(first?.bar).toBe(CAREER.barHeight);
    expect(last?.bar).toBe(CAREER.barHeight / 2);
    expect(first?.family).toBe('diamond');
    expect(arc?.scale).toEqual({ low: 900, high: 1100 });
  });

  it('breaks the line at a null rating, and leaves out what is null', () => {
    const arc = careerArc(
      [
        result({ season: 30 }),
        result({ season: 31 }),
        result({
          season: 32,
          rating: null,
          seasonPeak: null,
          matchesPlayed: null,
          tierId: null,
        }),
        result({ season: 33 }),
      ],
      13,
      null,
    );
    expect(arc?.lines.map((line) => line.length)).toEqual([2, 1]);
    expect(arc?.peakLines.map((line) => line.length)).toEqual([2, 1]);
    const gap = arc?.points[2];
    expect([gap?.y, gap?.peakY, gap?.bar, gap?.family]).toEqual([null, null, 0, 'unranked']);
  });

  it('has no chart with fewer than two rated seasons', () => {
    expect(careerArc([], 13, null)).toBeNull();
    expect(careerArc([result({})], 13, 30)).toBeNull();
    expect(careerArc([result({}), result({ season: 31, rating: null })], 13, null)).toBeNull();
  });

  it('marks the current season as so far, in the points and the description', () => {
    const rows = [
      result({ season: 30, rating: 900, seasonPeak: 950 }),
      result({ season: 31, rating: 1000, seasonPeak: 1080 }),
    ];
    const arc = careerArc(rows, 13, 31);
    expect(arc?.points.map((p) => p.soFar)).toEqual([false, true]);
    expect(arc?.points[1]?.title).toBe('Season 17, so far: 1000, peak 1080, 200 matches');
    expect(arc?.description).toBe(
      '2 seasons, Season 16 to Season 17 so far. Final rating 900 in Season 16, ' +
        '1000 in Season 17 so far. Highest season peak 1080, in Season 17.',
    );
    expect(careerArc(rows, 13, null)?.points.some((p) => p.soFar)).toBe(false);
  });

  it('labels short names, thinned so they fit, always with the last', () => {
    const rows = Array.from({ length: 30 }, (_, i) => result({ season: 10 + i }));
    const arc = careerArc(rows, 13, null);
    const ticks = arc?.points.filter((p) => p.tick !== null).map((p) => p.tick) ?? [];
    expect(ticks.length).toBeLessThanOrEqual(16);
    expect(ticks.at(-1)).toBe('S25');
    expect(ticks).toContain('L11');
  });
});

describe('currentSeason', () => {
  it('is the newest season any snapshot is in', () => {
    expect(currentSeason([{ season: 38 }, { season: null }, { season: 39 }])).toBe(39);
    expect(currentSeason([{ season: null }])).toBeNull();
    expect(currentSeason([])).toBeNull();
  });
});
