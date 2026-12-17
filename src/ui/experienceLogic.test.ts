import { describe, expect, it } from 'vitest';
import { levelOf } from '../core/analytics/experience.ts';
import { barPercent, levelLine, seasonBars } from './experienceLogic.ts';

describe('levelLine', () => {
  it('gives the wins and how far the next level is', () => {
    // Level 22 begins at 2,310 wins and takes 220.
    expect(levelLine(2345, levelOf(2345))).toBe('2,345 lifetime wins · 35 of 220 to level 23');
  });
});

describe('seasonBars', () => {
  it('names the playlist and counts down to the next 50', () => {
    expect(seasonBars([{ playlistId: 11, matches: 127, target: 150, progress: 0.54 }])).toEqual([
      { playlistId: 11, name: 'Ranked Doubles 2v2', text: '127 matches · 23 to 150', percent: 54 },
    ]);
    expect(seasonBars([{ playlistId: 13, matches: 1, target: 50, progress: 0.02 }])[0]?.text).toBe(
      '1 match · 49 to 50',
    );
  });

  it('keeps a sliver of bar at zero', () => {
    expect(barPercent(0)).toBe(1);
    expect(barPercent(1)).toBe(100);
  });
});
