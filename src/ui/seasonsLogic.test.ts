import { describe, expect, it } from 'vitest';
import type { SeasonResultRow } from '../core/tracker/types.ts';
import { formatCount, goalRate, lifetimeTiles, seasonChanges, seasonRows } from './seasonsLogic.ts';

const result = (changes: Partial<SeasonResultRow>): SeasonResultRow => ({
  season: 30,
  playlistId: 13,
  rating: 1000,
  tierId: 15,
  divisionId: 1,
  matchesPlayed: 1234,
  seasonPeak: 1050,
  ...changes,
});

describe('seasonRows', () => {
  it('keeps one playlist, newest season first, with text for each cell', () => {
    const rows = seasonRows(
      [result({ season: 30 }), result({ season: 32 }), result({ season: 31, playlistId: 11 })],
      13,
    );
    expect(rows.map((r) => r.season)).toEqual([32, 30]);
    expect(rows[1]).toEqual({
      season: 30,
      label: 'Season 16',
      rating: '1000',
      rank: 'Diamond III, Division II',
      tierId: 15,
      divisionId: 1,
      matches: '1,234',
      peak: '1050',
    });
  });

  it('shows a dash for what is missing', () => {
    const [row] = seasonRows(
      [result({ rating: null, tierId: null, matchesPlayed: null, seasonPeak: null })],
      13,
    );
    expect([row?.rating, row?.rank, row?.matches, row?.peak]).toEqual(['—', '—', '—', '—']);
  });
});

describe('lifetime', () => {
  it('formats the goal rate with one decimal', () => {
    expect(goalRate(25, 100)).toBe('25.0%');
    expect(goalRate(1, 3)).toBe('33.3%');
  });

  it('has no rate without shots', () => {
    expect(goalRate(5, 0)).toBe('—');
    expect(goalRate(null, 10)).toBe('—');
  });

  it('groups thousands', () => {
    expect(formatCount(12345)).toBe('12,345');
    expect(formatCount(null)).toBe('—');
  });

  it('lists the seven tiles', () => {
    const tiles = lifetimeTiles({
      wins: 10,
      goals: 20,
      mvps: 3,
      saves: 4,
      assists: 5,
      shots: 80,
      score: null,
      rewardLevel: null,
      rewardWins: null,
    });
    expect(tiles.map((t) => t.label)).toEqual([
      'Wins',
      'Goals',
      'Assists',
      'Saves',
      'Shots',
      'MVPs',
      'Goals per shot',
    ]);
    expect(tiles.at(-1)?.value).toBe('25.0%');
  });
});

describe('seasonChanges', () => {
  it('compares each season with the one before it', () => {
    const rows = seasonRows(
      [
        result({ season: 30, rating: 1000 }),
        result({ season: 31, rating: 1040 }),
        result({ season: 32, rating: 1010 }),
        result({ season: 29, rating: null }),
      ],
      13,
    );
    // Newest first: 32, 31, 30, 29. The oldest has nothing before it, and 30 sits on a dash.
    expect(seasonChanges(rows)).toEqual([-30, 40, null, null]);
  });
});
