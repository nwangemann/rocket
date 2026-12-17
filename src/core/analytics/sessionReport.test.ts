import { describe, expect, it } from 'vitest';
import type { LifetimeDay } from '../api/types.ts';
import type { StoredMatch } from './results.ts';
import { rankLabel, sessionReport, type ReportSnapshot, type ReportSync } from './sessionReport.ts';

const snap = (
  playlistId: number,
  matchesPlayed: number | null,
  rating: number | null,
  extra: Partial<ReportSnapshot> = {},
): ReportSnapshot => ({
  playlistId,
  season: 39,
  rating,
  tierId: 14,
  divisionId: 2,
  matchesPlayed,
  winStreak: null,
  ...extra,
});

const lifetime = (wins: number, goals: number) => ({
  wins,
  goals,
  assists: 50,
  saves: 80,
  shots: 300,
  mvps: null,
});

const sync = (
  id: number,
  snapshots: ReportSnapshot[],
  life: ReportSync['lifetime'] = null,
): ReportSync => ({
  id,
  receivedAt: `2026-12-${String(10 + id).padStart(2, '0')}T18:00:00.000Z`,
  localDate: `2026-12-${String(10 + id).padStart(2, '0')}`,
  snapshots,
  lifetime: life,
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

/** 30-day goals rate 1.1 at 2026-12-12: 11 goals over 10 matches since 2026-11-12. */
const rows30 = [row('2026-11-12', 98, null), row('2026-12-11', 100, 4), row('2026-12-12', 109, 6)];

const report = (earlier: ReportSync, later: ReportSync, stored: StoredMatch[] = []) =>
  sessionReport({ earlier, later, stored, steps: new Map([[13, 9]]), lifetimeRows: rows30 });

describe('rankLabel', () => {
  it('names the tier and the division from 1', () => {
    expect(rankLabel(14, 2)).toBe('Diamond II div 3');
    expect(rankLabel(15, 0)).toBe('Diamond III div 1');
    expect(rankLabel(15, null)).toBe('Diamond III');
  });
});

describe('sessionReport', () => {
  it('lists nothing when nothing moved', () => {
    const before = sync(1, [snap(13, 10, 1000), snap(11, 5, 900)], lifetime(100, 100));
    const after = sync(2, [snap(13, 10, 1000), snap(11, 5, 900)], lifetime(100, 100));
    expect(report(before, after)).toEqual({
      syncId: 2,
      previousSyncId: 1,
      receivedAt: after.receivedAt,
      previousReceivedAt: before.receivedAt,
      matches: 0,
      playlists: [],
      lifetime: [],
    });
  });

  it('gives each moved playlist its change, matches, result and streak, most matches first', () => {
    const before = sync(1, [snap(13, 10, 1000), snap(11, 5, 900), snap(10, 3, 700)]);
    const after = sync(2, [
      snap(13, 14, 1018, { winStreak: 3 }),
      snap(11, 7, 896, { winStreak: -1 }),
      snap(10, 3, 700),
    ]);
    const { playlists, matches } = report(before, after);
    expect(matches).toBe(6);
    expect(playlists.map((p) => p.playlistId)).toEqual([13, 11]);
    expect(playlists[0]).toEqual({
      playlistId: 13,
      ratingFrom: 1000,
      ratingTo: 1018,
      change: 18,
      matches: 4,
      // Estimate with k 9: round((4 + 2) / 2) = 3.
      result: { wins: 3, losses: 1, source: 'estimated', known: 0 },
      rank: null,
      streak: 3,
    });
    expect(playlists[1]).toMatchObject({ change: -4, matches: 2, streak: -1 });
  });

  it('reads the lifetime wins when only one playlist moved', () => {
    const before = sync(1, [snap(13, 10, 1000), snap(11, 5, 900)], lifetime(100, 100));
    const after = sync(2, [snap(13, 15, 1027), snap(11, 5, 900)], lifetime(104, 100));
    expect(report(before, after).playlists[0]?.result).toEqual({
      wins: 4,
      losses: 1,
      source: 'lifetime',
      known: 5,
    });
  });

  it('counts stored match results that cover the pair', () => {
    const before = sync(1, [snap(13, 10, 1000)]);
    const after = sync(2, [snap(13, 12, 1000)]);
    const stored: StoredMatch[] = [
      { playlistId: 13, season: 39, seasonCount: 11, result: 'win' },
      { playlistId: 13, season: 39, seasonCount: 12, result: 'loss' },
    ];
    expect(report(before, after, stored).playlists[0]?.result).toMatchObject({
      wins: 1,
      losses: 1,
      source: 'matches',
    });
  });

  it('gives a rank change only when the tier or division changed', () => {
    const before = sync(1, [snap(13, 10, 1000), snap(11, 5, 900)]);
    const after = sync(2, [snap(13, 14, 1030, { tierId: 15, divisionId: 0 }), snap(11, 7, 905)]);
    const [three, two] = report(before, after).playlists;
    expect(three?.rank).toEqual({
      from: { tierId: 14, divisionId: 2, label: 'Diamond II div 3' },
      to: { tierId: 15, divisionId: 0, label: 'Diamond III div 1' },
    });
    expect(two?.rank).toBeNull();
  });

  it('leaves the matches and result out across a season change', () => {
    const before = sync(1, [snap(13, 120, 1000)]);
    const after = sync(2, [snap(13, 2, 980, { season: 40 })]);
    expect(report(before, after).playlists[0]).toMatchObject({
      change: -20,
      matches: null,
      result: null,
    });
  });

  it('compares the lifetime rate with the 30-day rate (the worked numbers)', () => {
    const before = sync(1, [snap(13, 10, 1000), snap(11, 5, 900)], lifetime(100, 100));
    const after = sync(2, [snap(13, 14, 1018), snap(11, 7, 896)], lifetime(104, 109));
    const goals = report(before, after).lifetime.find((l) => l.stat === 'goals');
    // 9 goals in 6 matches, 1.5 a match, above 1.1.
    expect(goals).toEqual({
      stat: 'goals',
      change: 9,
      matches: 6,
      rate: 1.5,
      rate30: 1.1,
      comparison: 'above',
    });
    // Only the counts that moved; assists, saves and shots stayed put and mvps is unknown.
    expect(report(before, after).lifetime.map((l) => l.stat)).toEqual(['wins', 'goals']);
  });

  it('says below and same as by the rounded values, and leaves out a missing 30-day rate', () => {
    const before = sync(1, [snap(13, 10, 1000)], lifetime(100, 100));
    const below = sync(2, [snap(13, 16, 1018)], lifetime(100, 106));
    expect(report(before, below).lifetime[0]).toMatchObject({ rate: 1, comparison: 'below' });
    const same = sync(2, [snap(13, 20, 1018)], lifetime(100, 111));
    expect(report(before, same).lifetime[0]).toMatchObject({ rate: 1.1, comparison: 'same' });
    const none = sessionReport({
      earlier: before,
      later: below,
      stored: [],
      steps: new Map(),
      lifetimeRows: [],
    });
    expect(none.lifetime[0]).toMatchObject({ rate: 1, rate30: null, comparison: null });
  });

  it('has no lifetime lines when either sync has no lifetime counts', () => {
    const before = sync(1, [snap(13, 10, 1000)]);
    const after = sync(2, [snap(13, 14, 1018)], lifetime(104, 109));
    expect(report(before, after).lifetime).toEqual([]);
  });
});
