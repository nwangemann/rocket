import { describe, expect, it } from 'vitest';
import { seasonStarts } from './seasonStarts.ts';

const at = (playlistId: number, date: string, rating: number, tierId = 15, divisionId = 0) => ({
  playlistId,
  date,
  rating,
  tierId,
  divisionId,
});
const end = (season: number, playlistId: number, rating: number, tierId = 15, divisionId = 0) => ({
  season,
  playlistId,
  rating,
  tierId,
  divisionId,
});

// Three playlists on the same days. Season 38 ends on 03-09; 10 is not played after it.
const HISTORY = [
  at(10, '2026-03-02', 650),
  at(11, '2026-03-02', 990),
  at(13, '2026-03-02', 940),
  at(10, '2026-03-09', 656),
  at(11, '2026-03-09', 997),
  at(13, '2026-03-09', 942),
  at(10, '2026-03-13', 656),
  at(11, '2026-03-13', 1004),
  at(13, '2026-03-13', 898),
  at(10, '2026-03-20', 656),
  at(11, '2026-03-20', 1010),
  at(13, '2026-03-20', 905),
];
const RESULTS = [end(38, 10, 656), end(38, 11, 997), end(38, 13, 942)];

describe('seasonStarts', () => {
  it('starts a season on the day after the last one that matches the season results', () => {
    expect(seasonStarts(RESULTS, HISTORY, [])).toEqual([{ season: 39, date: '2026-03-13' }]);
  });

  it('keeps the first sync of a season when it is earlier, or when the history cannot tell', () => {
    expect(seasonStarts(RESULTS, HISTORY, [{ season: 39, date: '2026-03-11' }])).toEqual([
      { season: 39, date: '2026-03-11' },
    ]);
    expect(
      seasonStarts(RESULTS, HISTORY, [
        { season: 39, date: '2026-03-18' },
        { season: 40, date: '2026-06-20' },
      ]),
    ).toEqual([
      { season: 39, date: '2026-03-13' },
      { season: 40, date: '2026-06-20' },
    ]);
  });

  it('needs two playlists and more than half of them to agree on the day', () => {
    // Only the unplayed playlist still stands at its result anywhere.
    const moved = [end(38, 10, 656), end(38, 11, 1), end(38, 13, 2)];
    expect(seasonStarts(moved, HISTORY, [])).toEqual([]);
    expect(seasonStarts([end(38, 10, 656)], HISTORY, [])).toEqual([]);
  });

  it('compares tier and division as well as the rating', () => {
    const other = [end(38, 10, 656, 14), end(38, 11, 997, 14), end(38, 13, 942, 14)];
    expect(seasonStarts(other, HISTORY, [])).toEqual([]);
  });

  it('gives nothing for a season that ends on the last day of the history', () => {
    const last = [end(38, 10, 656), end(38, 11, 1010), end(38, 13, 905)];
    expect(seasonStarts(last, HISTORY, [])).toEqual([]);
  });

  it('drops a start that would not come after the season before it', () => {
    const seen = [
      { season: 39, date: '2026-03-13' },
      { season: 40, date: '2026-03-13' },
    ];
    expect(seasonStarts([], [], seen)).toEqual([{ season: 39, date: '2026-03-13' }]);
  });
});
