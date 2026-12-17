import { describe, expect, it } from 'vitest';
import type { DistributionRow } from '../tracker/types.ts';
import { ladderIndex, population, shareBelow, type PopulationSync } from './population.ts';

// Gold III div 1 .. Platinum I div 2: 100 players in each of 6 divisions, 600 in all.
const rows: DistributionRow[] = [
  { tierId: 9, division: 0, players: 100 },
  { tierId: 9, division: 1, players: 100 },
  { tierId: 9, division: 2, players: 100 },
  { tierId: 9, division: 3, players: 100 },
  { tierId: 10, division: 0, players: 100 },
  { tierId: 10, division: 1, players: 100 },
];

describe('shareBelow', () => {
  it('counts the players in every tier and division below the given one', () => {
    expect(shareBelow(rows, 9, 0)).toBe(0);
    expect(shareBelow(rows, 9, 2)).toBe(33.3);
    expect(shareBelow(rows, 10, 0)).toBe(66.7);
    expect(shareBelow(rows, 10, 1)).toBe(83.3);
  });

  it('gives 100 above the curve, 0 below it, and null for an empty distribution', () => {
    expect(shareBelow(rows, 15, 0)).toBe(100);
    expect(shareBelow(rows, 1, 0)).toBe(0);
    expect(shareBelow([], 9, 0)).toBeNull();
    expect(shareBelow([{ tierId: 9, division: 0, players: 0 }], 9, 1)).toBeNull();
  });

  it('weights by players, not by divisions', () => {
    const lopsided: DistributionRow[] = [
      { tierId: 5, division: 0, players: 900 },
      { tierId: 5, division: 1, players: 50 },
      { tierId: 5, division: 2, players: 50 },
    ];
    expect(shareBelow(lopsided, 5, 1)).toBe(90);
    expect(shareBelow(lopsided, 5, 2)).toBe(95);
  });
});

describe('ladderIndex', () => {
  it('orders a tier above every division of the tier before', () => {
    expect(ladderIndex(10, 0)).toBeGreaterThan(ladderIndex(9, 3));
    expect(ladderIndex(9, 3)).toBe(39);
  });
});

const sync = (n: number, changes: Partial<PopulationSync> = {}): PopulationSync => ({
  syncId: n,
  localDate: `2026-12-0${n}`,
  rows,
  tierId: 9,
  divisionId: n,
  percentile: 50 + n,
  ...changes,
});

describe('population', () => {
  it('draws the latest distribution with the marker there and earlier places as a trail', () => {
    const result = population(11, [sync(1), sync(2), sync(3)]);
    expect(result).toEqual({
      playlistId: 11,
      localDate: '2026-12-03',
      rows,
      total: 600,
      marker: { localDate: '2026-12-03', tierId: 9, division: 3, shareBelow: 50 },
      percentile: 53,
      trail: [
        { localDate: '2026-12-01', tierId: 9, division: 1, shareBelow: 16.7 },
        { localDate: '2026-12-02', tierId: 9, division: 2, shareBelow: 33.3 },
      ],
    });
  });

  it('reads each place against the distribution of its own sync', () => {
    const fewer = rows.map((r) =>
      r.tierId === 9 && r.division === 0 ? { ...r, players: 400 } : r,
    );
    const result = population(11, [sync(1, { rows: fewer }), sync(2)]);
    // 400 below of 900 then.
    expect(result?.trail[0]?.shareBelow).toBe(44.4);
  });

  it('leaves out a sync without a rank from the trail, and the marker when the latest has none', () => {
    const result = population(11, [sync(1, { tierId: null }), sync(2, { divisionId: null })]);
    expect(result?.trail).toEqual([]);
    expect(result?.marker).toBeNull();
    expect(result?.total).toBe(600);
  });

  it('is null without a distribution, and skips a sync whose distribution was empty', () => {
    expect(population(11, [])).toBeNull();
    expect(population(11, [sync(1, { rows: [] })])).toBeNull();
    expect(population(11, [sync(1), sync(2, { rows: [] })])?.localDate).toBe('2026-12-01');
  });
});
