import { describe, expect, it } from 'vitest';
import history from '../../../fixtures/tracker/history.json';
import profile from '../../../fixtures/tracker/profile.json';
import seasonEmpty from '../../../fixtures/tracker/season-empty.json';
import season38 from '../../../fixtures/tracker/season-38.json';
import { parseHistory, parseProfile, parseSeasonSegments } from './parse.ts';

function clone(value: unknown): any {
  return structuredClone(value);
}

describe('parseProfile', () => {
  const parsed = parseProfile(profile);

  it('reads the player and the current season', () => {
    expect(parsed.handle).toBe('DemoPlayer');
    expect(parsed.playerId).toBe(1000001);
    expect(parsed.currentSeason).toBe(39);
  });

  it('gives one snapshot per playlist segment', () => {
    expect(parsed.snapshots.map((s) => s.playlistId)).toEqual([0, 10, 11, 13]);
  });

  it('reads rating, tier, division, matches, percentile and season peak', () => {
    const s13 = parsed.snapshots.find((s) => s.playlistId === 13);
    expect(s13).toEqual({
      playlistId: 13,
      season: 39,
      rating: 1010,
      tierId: 15,
      divisionId: 1,
      matchesPlayed: 40,
      winStreak: -1,
      percentile: 57,
      seasonPeak: 1033,
      toNextDivision: 8,
      toPreviousDivision: 9,
    });
  });

  it('leaves the points to the next division null where the profile gives none', () => {
    expect(parsed.snapshots.find((s) => s.playlistId === 11)?.toNextDivision).toBeNull();
  });

  it('reads the win streak from the signed display value, not the value', () => {
    const streaks = Object.fromEntries(parsed.snapshots.map((s) => [s.playlistId, s.winStreak]));
    expect(streaks).toEqual({ 0: 0, 10: -2, 11: 2, 13: -1 });
  });

  it('stores null for a null peak rating and a missing percentile', () => {
    const casual = parsed.snapshots.find((s) => s.playlistId === 0);
    expect(casual?.seasonPeak).toBeNull();
    const s11 = clone(profile);
    for (const seg of s11.data.segments) delete seg.stats?.rating?.percentile;
    expect(parseProfile(s11).snapshots.every((s) => s.percentile === null)).toBe(true);
  });

  it('reads the lifetime overview', () => {
    expect(parsed.lifetime).toEqual({
      wins: 1500,
      goals: 2900,
      mvps: 480,
      saves: 1900,
      assists: 1400,
      shots: 6600,
      score: 450000.5,
      rewardLevel: 13,
      rewardWins: 4,
    });
  });

  it('reads the all-time peaks with tier and division from their names', () => {
    expect(parsed.allTimePeaks).toEqual([
      { playlistId: 13, rating: 1090, tierId: 16, divisionId: 0, season: 37 },
      { playlistId: 11, rating: 960, tierId: 14, divisionId: 2, season: 36 },
      { playlistId: 10, rating: 760, tierId: 12, divisionId: 1, season: 31 },
    ]);
  });

  it('turns the current season playlist segments into season results', () => {
    expect(parsed.seasonResults).toHaveLength(4);
    expect(parsed.seasonResults.find((r) => r.playlistId === 13)).toEqual({
      season: 39,
      playlistId: 13,
      rating: 1010,
      tierId: 15,
      divisionId: 1,
      matchesPlayed: 40,
      seasonPeak: 1033,
    });
  });

  it('stores null for a stat that was removed, and does not throw', () => {
    const p = clone(profile);
    for (const seg of p.data.segments) {
      if (seg.type === 'playlist') {
        delete seg.stats.winStreak;
        delete seg.stats.matchesPlayed;
      }
      if (seg.type === 'overview') delete seg.stats.mVPs;
    }
    const out = parseProfile(p);
    expect(out.snapshots.every((s) => s.winStreak === null && s.matchesPlayed === null)).toBe(true);
    expect(out.lifetime?.mvps).toBeNull();
    expect(out.lifetime?.wins).toBe(1500);
  });

  it('stores null for null values and a null win streak display value', () => {
    const p = clone(profile);
    const seg = p.data.segments.find((s: any) => s.attributes?.playlistId === 13);
    seg.stats.rating.value = null;
    seg.stats.matchesPlayed.value = null;
    seg.stats.winStreak.displayValue = null;
    const s13 = parseProfile(p).snapshots.find((s) => s.playlistId === 13);
    expect(s13?.rating).toBeNull();
    expect(s13?.matchesPlayed).toBeNull();
    expect(s13?.winStreak).toBeNull();
  });

  it('accepts the response with or without the data wrapper', () => {
    expect(parseProfile((profile as any).data).snapshots).toHaveLength(4);
  });

  it('never throws on rubbish', () => {
    for (const bad of [
      null,
      undefined,
      5,
      'x',
      [],
      {},
      { data: null },
      { data: { segments: 4 } },
    ]) {
      const out = parseProfile(bad);
      expect(out.snapshots).toEqual([]);
      expect(out.lifetime).toBeNull();
      expect(out.handle).toBeNull();
    }
  });
});

describe('parseHistory', () => {
  const points = parseHistory(history);

  it('flattens the playlists into dated points', () => {
    expect(points).toHaveLength(22);
    expect(points.filter((p) => p.playlistId === 13).map((p) => [p.date, p.rating])).toEqual([
      ['2026-01-05', 1000],
      ['2026-01-06', 1009],
      ['2026-01-08', 991],
      ['2026-01-12', 1000],
      ['2026-01-14', 1018],
      ['2026-01-20', 1010],
    ]);
  });

  it('keeps tier and division ids', () => {
    expect(points.find((p) => p.playlistId === 13 && p.date === '2026-01-08')).toEqual({
      playlistId: 13,
      date: '2026-01-08',
      rating: 991,
      tierId: 14,
      divisionId: 3,
    });
  });

  it('skips points with no rating or no date, and bad playlist keys', () => {
    const h = clone(history);
    h.data['13'][0].rating = null;
    h.data['13'][1].collectDate = null;
    h.data['abc'] = [{ rating: 5, collectDate: '2026-01-01T00:00:00+00:00' }];
    h.data['11'] = 'nope';
    const out = parseHistory(h);
    expect(out.filter((p) => p.playlistId === 13)).toHaveLength(4);
    expect(out.some((p) => Number.isNaN(p.playlistId))).toBe(false);
    expect(out.filter((p) => p.playlistId === 11)).toEqual([]);
  });

  it('stores null tier ids when absent', () => {
    const h = { data: { '13': [{ rating: 900, collectDate: '2026-02-01T00:00:00+00:00' }] } };
    expect(parseHistory(h)).toEqual([
      { playlistId: 13, date: '2026-02-01', rating: 900, tierId: null, divisionId: null },
    ]);
  });

  it('never throws on rubbish', () => {
    for (const bad of [null, 3, [], {}, { data: [] }]) expect(parseHistory(bad)).toEqual([]);
  });
});

describe('parseSeasonSegments', () => {
  it('reads each playlist segment as a season result', () => {
    const rows = parseSeasonSegments(season38);
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.season === 38)).toBe(true);
    expect(rows.find((r) => r.playlistId === 13)).toMatchObject({ rating: 1033 });
  });

  it('returns no rows for a season the player did not play', () => {
    expect(parseSeasonSegments(seasonEmpty)).toEqual([]);
  });

  it('uses the given season when a segment has none', () => {
    const s = clone(season38);
    delete s.data[0].attributes.season;
    const rows = parseSeasonSegments(s, 38);
    expect(rows.find((r) => r.playlistId === 13)?.season).toBe(38);
    expect(parseSeasonSegments(s)).toHaveLength(3);
  });

  it('never throws on rubbish', () => {
    for (const bad of [null, 1, 'a', {}, { data: {} }])
      expect(parseSeasonSegments(bad)).toEqual([]);
  });
});
