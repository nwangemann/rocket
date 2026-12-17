import { describe, expect, it } from 'vitest';
import type { LifetimeDay } from '../api/types.ts';
import { matchesBetween, matchesOver, perMatch, rate30, rateBetween } from './perMatch.ts';

const playlist = (
  playlistId: number,
  matchesPlayed: number | null,
  season: number | null = 39,
) => ({
  playlistId,
  season,
  matchesPlayed,
});

const row = (localDate: string, goals: number, matchesSince: number | null): LifetimeDay => ({
  localDate,
  wins: 1,
  goals,
  mvps: null,
  saves: 2,
  assists: 3,
  shots: 4,
  matchesSince,
});

describe('matchesBetween', () => {
  it('adds up what each playlist played (the worked numbers)', () => {
    const earlier = [playlist(13, 10), playlist(11, 5)];
    const later = [playlist(13, 14), playlist(11, 7)];
    expect(matchesBetween(earlier, later)).toBe(6);
    expect(perMatch(109 - 100, 6)).toBe(1.5);
  });

  it('is zero when nothing was played', () => {
    expect(matchesBetween([playlist(13, 10)], [playlist(13, 10)])).toBe(0);
  });

  it('is null when a playlist changed season, lacks a count, is new or went down', () => {
    const earlier = [playlist(13, 10)];
    expect(matchesBetween(earlier, [playlist(13, 14, 40)])).toBeNull();
    expect(matchesBetween(earlier, [playlist(13, null)])).toBeNull();
    expect(matchesBetween([playlist(13, null)], [playlist(13, 14)])).toBeNull();
    expect(matchesBetween(earlier, [playlist(13, 14), playlist(11, 3)])).toBeNull();
    expect(matchesBetween(earlier, [playlist(13, 9)])).toBeNull();
    expect(matchesBetween([], [])).toBeNull();
  });
});

describe('perMatch', () => {
  it('rounds to one decimal and needs matches', () => {
    expect(perMatch(2, 3)).toBe(0.7);
    expect(perMatch(0, 3)).toBe(0);
    expect(perMatch(9, 0)).toBeNull();
    expect(perMatch(9, null)).toBeNull();
    expect(perMatch(null, 6)).toBeNull();
    expect(perMatch(-1, 6)).toBeNull();
  });
});

describe('matchesOver and rateBetween', () => {
  const rows = [row('2026-01-01', 100, null), row('2026-01-02', 104, 2), row('2026-01-03', 109, 4)];

  it('sums the matches after the first row up to the second', () => {
    expect(matchesOver(rows, 0, 2)).toBe(6);
    expect(rateBetween(rows, 0, 2, 'goals')).toBe(1.5);
    expect(rateBetween(rows, 1, 2, 'goals')).toBe(1.3);
  });

  it('is null when any step is unknown or a count is missing', () => {
    const broken = [rows[0]!, row('2026-01-02', 104, null), rows[2]!];
    expect(matchesOver(broken, 0, 2)).toBeNull();
    expect(rateBetween(rows, 0, 2, 'mvps')).toBeNull();
    expect(matchesOver(rows, 2, 2)).toBeNull();
  });
});

describe('rate30', () => {
  // A = 2026-03-02, B = the last sync at or before 01-31, C = at or before 01-01.
  const rows = [
    row('2026-01-01', 100, null),
    row('2026-01-31', 110, 10),
    row('2026-02-20', 120, 5),
    row('2026-03-02', 130, 5),
  ];

  it('gives the rate of the last 30 days and the arrow against the 30 before', () => {
    expect(rate30(rows, 'goals')).toEqual({ rate: 2, previous: 1, direction: 'up' });
  });

  it('has no arrow without an older sync, or when the rounded rates are equal', () => {
    expect(rate30(rows.slice(1), 'goals')).toEqual({ rate: 2, previous: null, direction: null });
    expect(rate30(rows, 'saves')).toEqual({ rate: 0, previous: 0, direction: null });
  });

  it('falls', () => {
    const slower = [rows[0]!, row('2026-01-31', 140, 10), row('2026-03-02', 150, 10)];
    expect(rate30(slower, 'goals')).toEqual({ rate: 1, previous: 4, direction: 'down' });
  });

  it('is null without a sync 30 days back', () => {
    expect(rate30(rows.slice(2), 'goals')).toBeNull();
    expect(rate30([], 'goals')).toBeNull();
    expect(rate30([rows[0]!, row('2026-01-31', 110, null)], 'goals')).toBeNull();
  });
});
