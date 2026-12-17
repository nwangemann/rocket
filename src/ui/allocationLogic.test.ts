import { describe, expect, it } from 'vitest';
import { allocationBars, allocationLine, signedTenths } from './allocationLogic.ts';

const WORKED = {
  season: 39,
  total: 100,
  rows: [
    { playlistId: 13, matches: 60, share: 60, change: 45, perMatch: 0.8 },
    { playlistId: 11, matches: 30, share: 30, change: -12, perMatch: -0.4 },
    { playlistId: 10, matches: 10, share: 10, change: null, perMatch: null },
  ],
};

describe('allocationBars', () => {
  it('writes shares and changes, scaling the change bars to the largest change', () => {
    const bars = allocationBars(WORKED);
    expect(bars.map((b) => [b.name, b.shareText, b.changeText, b.perMatchText, b.tone])).toEqual([
      ['Ranked Standard 3v3', '60% · 60 matches', '+45', '+0.8 / match', 'up'],
      ['Ranked Doubles 2v2', '30% · 30 matches', '−12', '−0.4 / match', 'down'],
      ['Ranked Duel 1v1', '10% · 10 matches', '—', '—', 'neutral'],
    ]);
    expect(bars.map((b) => Math.round(b.reach))).toEqual([100, -27, 0]);
  });
});

describe('allocationLine', () => {
  it('is null with two playlists or more', () => {
    expect(allocationLine(WORKED)).toBeNull();
  });

  it('says it in one line for one playlist', () => {
    const one = { season: 39, total: 60, rows: WORKED.rows.slice(0, 1) };
    expect(allocationLine(one)).toBe(
      'All 60 matches in Season 25 were Ranked Standard 3v3: +45, +0.8 per match.',
    );
    const unknown = { season: 39, total: 10, rows: WORKED.rows.slice(2) };
    expect(allocationLine(unknown)).toBe('All 10 matches in Season 25 were Ranked Duel 1v1.');
  });

  it('says so with no ranked matches', () => {
    expect(allocationLine({ season: 3, total: 0, rows: [] })).toBe(
      'No ranked matches in Season 3 (legacy).',
    );
  });
});

describe('signedTenths', () => {
  it('keeps one decimal and a true minus', () => {
    expect([signedTenths(1), signedTenths(-0.4), signedTenths(0)]).toEqual(['+1.0', '−0.4', '0.0']);
  });
});
