import { describe, expect, it } from 'vitest';
import type { OverviewSnapshot } from '../core/api/types.ts';
import { WORKED } from '../core/analytics/fixture.ts';
import { buildTiles, formOf, rankText, signed, streakOf, topPercent } from './tilesLogic.ts';

const snapshot: OverviewSnapshot = {
  playlistId: 13,
  season: 39,
  rating: 1010,
  tierId: 15,
  divisionId: 2,
  matchesPlayed: 40,
  winStreak: 1,
  percentile: 50,
  seasonPeak: 1018,
  toNextDivision: null,
  toPreviousDivision: null,
  localDate: '2026-01-20',
};

const at = (date: string, rating: number, tierId: number, divisionId: number) => ({
  ...WORKED[0]!,
  date,
  rating,
  tierId,
  divisionId,
});

const byId = (tiles: ReturnType<typeof buildTiles>, id: string) => {
  const tile = tiles.find((t) => t.id === id);
  if (!tile) throw new Error(`no tile ${id}`);
  return tile;
};

describe('signed', () => {
  it('uses a plus, a real minus and a bare zero', () => {
    expect(signed(10)).toBe('+10');
    expect(signed(-8)).toBe('−8');
    expect(signed(0)).toBe('0');
  });
});

describe('rankText', () => {
  it('names the tier and the division', () => {
    expect(rankText(15, 2)).toBe('Diamond III, Division III');
  });
  it('leaves the division off the unranked tier and handles unknowns', () => {
    expect(rankText(0, 1)).toBe('Unranked');
    expect(rankText(null, null)).toBe('Rank unknown');
  });
});

describe('buildTiles on the worked example', () => {
  const tiles = buildTiles({
    points: WORKED,
    snapshot,
    peak: { playlistId: 13, rating: 1018, tierId: 15, divisionId: 1, season: 20 },
  });

  it('shows the current rating with its rank', () => {
    expect(byId(tiles, 'current')).toMatchObject({
      value: '1010',
      detail: 'Diamond III, Division III',
    });
  });

  it('carries the badge and no gauge when the next tier floor is unknown', () => {
    expect(byId(tiles, 'current')).toMatchObject({ badge: { tierId: 15, divisionId: 2 } });
    expect(byId(tiles, 'current').progress).toBeNull();
    expect(byId(tiles, 'current').floors).toBeNull();
  });

  it('carries the two floors the gauge is measured between', () => {
    const next = [...WORKED, { ...WORKED.at(-1)!, rating: 1080, tierId: 16 }];
    const current = byId(buildTiles({ points: next, snapshot, peak: null }), 'current');
    expect(current.floors).toEqual({ from: expect.any(Number), to: 1080, estimated: true });
  });

  it('measures the gauge between the ladder floors of a playlist that has them', () => {
    const current = byId(
      buildTiles({ playlistId: 13, points: WORKED, snapshot, peak: null }),
      'current',
    );
    expect(current.floors).toEqual({ from: 995, to: 1075, estimated: false });
    expect(current.progress).toBeCloseTo(15 / 80, 10);
  });

  it('reads the next floor from the points to the next division, not from an earlier season', () => {
    // Champion I was held at 1061 last season; this season 1068 is still Diamond III.
    const points = [
      at('2026-05-16', 1061, 16, 0),
      at('2026-12-16', 1021, 15, 1),
      at('2026-12-21', 1068, 15, 3),
    ];
    const now = {
      ...snapshot,
      rating: 1068,
      divisionId: 3,
      toNextDivision: 3,
      toPreviousDivision: 16,
    };
    const current = byId(
      buildTiles({
        points,
        snapshot: now,
        peak: null,
        seasonMarkers: [{ season: 39, date: '2026-12-16' }],
      }),
      'current',
    );
    expect(current.floors).toEqual({ from: 995, to: 1071, estimated: true });
    expect(current.progress).toBeCloseTo(73 / 76, 10);
  });

  it('counts periods back from the last point', () => {
    expect(byId(tiles, 'change-7')).toMatchObject({ value: '+10', tone: 'up', partial: false });
    expect(byId(tiles, 'change-30')).toMatchObject({ value: '+10', partial: true });
    expect(byId(tiles, 'change-365').partial).toBe(true);
  });

  it('shows the drawdown and the peak', () => {
    expect(byId(tiles, 'drawdown')).toMatchObject({
      value: '−8',
      tone: 'down',
      detail: 'Peak 1018, 6 days ago',
    });
    expect(byId(tiles, 'peak')).toMatchObject({
      value: '1018',
      detail: expect.stringContaining('Season 6'),
    });
  });
});

describe('buildTiles without enough data', () => {
  it('shows dashes for the changes of a one-point series but keeps the rating', () => {
    const tiles = buildTiles({ points: WORKED.slice(0, 1), snapshot: null, peak: null });
    expect(byId(tiles, 'current').value).toBe('1000');
    expect(byId(tiles, 'change-7')).toMatchObject({ value: '—', partial: false });
    expect(byId(tiles, 'peak').value).toBe('—');
  });

  it('shows dashes everywhere for an empty series', () => {
    const tiles = buildTiles({ points: [], snapshot: null, peak: null });
    expect(tiles.map((t) => t.value)).toEqual(Array(7).fill('—'));
  });
});

describe('topPercent', () => {
  it('is the share not below, rounded and never under 1', () => {
    expect(topPercent(80)).toBe('Top 20%');
    expect(topPercent(99.9)).toBe('Top 1%');
    expect(topPercent(null)).toBeNull();
  });
});

describe('streakOf', () => {
  it('names a run of wins or losses and shows none for zero or unknown', () => {
    expect(streakOf(3)).toEqual({ text: 'W3', spoken: '3 wins in a row', tone: 'up' });
    expect(streakOf(-2)).toEqual({ text: 'L2', spoken: '2 losses in a row', tone: 'down' });
    expect(streakOf(0)).toBeNull();
    expect(streakOf(null)).toBeNull();
  });
});

describe('formOf', () => {
  it('is null with fewer than three results', () => {
    expect(formOf(['win', 'loss'])).toBeNull();
  });

  it('says the run and the record in words', () => {
    expect(formOf(['win', 'loss', 'win'])?.spoken).toBe(
      'Last 3 matches, oldest first: win, loss, win. 2 wins, 1 loss.',
    );
  });
});
