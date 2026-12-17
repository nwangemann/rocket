import { describe, expect, it } from 'vitest';
import { allocation, allocationSeasons, perMatch, type AllocationInput } from './allocation.ts';

const MARKERS = [
  { season: 24, date: '2025-10-01' },
  { season: 25, date: '2026-01-01' },
];

/** The worked example: season 25 is current, 3v3 60 matches +45, 2v2 30 −12, 1v1 10 +6. */
const WORKED: AllocationInput = {
  snapshots: [
    { playlistId: 13, season: 25, matchesPlayed: 60 },
    { playlistId: 11, season: 25, matchesPlayed: 30 },
    { playlistId: 10, season: 25, matchesPlayed: 10 },
    { playlistId: 0, season: 25, matchesPlayed: 200 },
    { playlistId: 61, season: 25, matchesPlayed: 0 },
  ],
  seasonResults: [
    { season: 24, playlistId: 13, matchesPlayed: 80 },
    { season: 24, playlistId: 11, matchesPlayed: 20 },
    { season: 23, playlistId: 13, matchesPlayed: 0 },
    { season: 25, playlistId: 13, matchesPlayed: 55 },
  ],
  series: [
    {
      playlistId: 13,
      points: [
        { date: '2025-12-20', rating: 900 },
        { date: '2025-12-31', rating: 950 },
        { date: '2026-01-01', rating: 1000 },
        { date: '2026-02-01', rating: 1030 },
        { date: '2026-03-01', rating: 1045 },
      ],
    },
    {
      playlistId: 11,
      points: [
        { date: '2026-01-03', rating: 800 },
        { date: '2026-02-10', rating: 788 },
      ],
    },
    {
      playlistId: 10,
      points: [
        { date: '2026-01-05', rating: 700 },
        { date: '2026-01-20', rating: 706 },
      ],
    },
  ],
  markers: MARKERS,
};

describe('allocation', () => {
  it('gives the worked shares and per-match changes, largest first', () => {
    const result = allocation(WORKED, 25);
    expect(result.total).toBe(100);
    expect(result.rows).toEqual([
      { playlistId: 13, matches: 60, share: 60, change: 45, perMatch: 0.8 },
      { playlistId: 11, matches: 30, share: 30, change: -12, perMatch: -0.4 },
      { playlistId: 10, matches: 10, share: 10, change: 6, perMatch: 0.6 },
    ]);
  });

  it('takes a past season from the season results and ends it at the next marker', () => {
    const result = allocation(WORKED, 24);
    expect(result.rows).toEqual([
      { playlistId: 13, matches: 80, share: 80, change: 50, perMatch: 0.6 },
      { playlistId: 11, matches: 20, share: 20, change: null, perMatch: null },
    ]);
  });

  it('leaves the change null with one point in the season or no marker for it', () => {
    const one = allocation(
      { ...WORKED, series: [{ playlistId: 13, points: [{ date: '2026-02-01', rating: 1 }] }] },
      25,
    );
    expect(one.rows[0]).toMatchObject({ playlistId: 13, change: null, perMatch: null });
    const unmarked = allocation({ ...WORKED, markers: [] }, 25);
    expect(unmarked.rows.every((row) => row.change === null)).toBe(true);
  });

  it('has no rows for a season without ranked matches', () => {
    expect(allocation(WORKED, 23)).toEqual({ season: 23, total: 0, rows: [] });
  });
});

describe('allocationSeasons', () => {
  it('lists the seasons with ranked matches, newest first', () => {
    expect(allocationSeasons(WORKED)).toEqual([25, 24]);
  });
});

describe('perMatch', () => {
  it('rounds to one decimal, halves away from zero', () => {
    expect(perMatch(45, 60)).toBe(0.8);
    expect(perMatch(-45, 60)).toBe(-0.8);
    expect(perMatch(-12, 30)).toBe(-0.4);
    expect(perMatch(null, 30)).toBeNull();
  });
});
