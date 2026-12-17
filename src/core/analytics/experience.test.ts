import { describe, expect, it } from 'vitest';
import { levelOf, levelStart, seasonProgress } from './experience.ts';

describe('levelOf', () => {
  it('starts at level 1 and takes 10 more wins for each level', () => {
    expect([1, 2, 3, 4, 5].map(levelStart)).toEqual([0, 10, 30, 60, 100]);
    expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 10, progress: 0 });
    expect(levelOf(9)).toMatchObject({ level: 1, into: 9 });
    expect(levelOf(10)).toEqual({ level: 2, into: 0, needed: 20, progress: 0 });
    expect(levelOf(45)).toEqual({ level: 3, into: 15, needed: 30, progress: 0.5 });
  });

  it('agrees with the level starts at every boundary', () => {
    for (let level = 2; level <= 60; level += 1) {
      expect(levelOf(levelStart(level)).level).toBe(level);
      expect(levelOf(levelStart(level) - 1).level).toBe(level - 1);
    }
  });

  it('treats a negative count as none', () => {
    expect(levelOf(-3).level).toBe(1);
  });
});

describe('seasonProgress', () => {
  const snapshots = [
    { playlistId: 10, season: 39, matchesPlayed: 0 },
    { playlistId: 11, season: 39, matchesPlayed: 127 },
    { playlistId: 13, season: 39, matchesPlayed: 100 },
    { playlistId: 27, season: 38, matchesPlayed: 40 },
    { playlistId: 28, season: 39, matchesPlayed: null },
  ];

  it('counts each played playlist of the season towards the next 50', () => {
    expect(seasonProgress(snapshots, 39)).toEqual([
      { playlistId: 11, matches: 127, target: 150, progress: 0.54 },
      { playlistId: 13, matches: 100, target: 150, progress: 0 },
    ]);
  });

  it('has nothing without a season', () => {
    expect(seasonProgress(snapshots, null)).toEqual([]);
  });
});
