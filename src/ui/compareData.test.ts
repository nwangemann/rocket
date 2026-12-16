import { describe, expect, it } from 'vitest';
import { series } from '../core/analytics/fixture.ts';
import {
  comparable,
  compareLines,
  compareRows,
  signed,
  type CompareSeries,
} from './compareData.ts';

const one: CompareSeries = {
  id: 10,
  name: 'Ranked Duel 1v1',
  points: series([
    ['2026-01-01', 500],
    ['2026-01-03', 520],
    ['2026-01-05', 510],
  ]),
};
const two: CompareSeries = {
  id: 11,
  name: 'Ranked Doubles 2v2',
  points: series([
    ['2026-01-02', 700],
    ['2026-01-04', 690],
  ]),
};
const lonely: CompareSeries = { id: 13, name: 'x', points: series([['2026-01-01', 1]]) };

describe('compare data', () => {
  it('leaves out a playlist with fewer than two points', () => {
    expect(comparable([one, two, lonely]).map((s) => s.id)).toEqual([10, 11]);
  });

  it('draws every playlist as change from its first point on or after the start', () => {
    const lines = compareLines([one, two], '2026-01-02');
    // Earlier points stay, below zero here, so the view can move back.
    expect(lines[0]?.data).toEqual([
      { time: '2026-01-01', value: -20 },
      { time: '2026-01-03', value: 0 },
      { time: '2026-01-05', value: -10 },
    ]);
    expect(lines[1]?.data).toEqual([
      { time: '2026-01-02', value: 0 },
      { time: '2026-01-04', value: -10 },
    ]);
  });

  it('reads each playlist at the last point on or before a day', () => {
    expect(compareRows([one, two], '2026-01-01', '2026-01-04')).toEqual([
      { id: 10, name: 'Ranked Duel 1v1', change: 20, rating: 520 },
      { id: 11, name: 'Ranked Doubles 2v2', change: -10, rating: 690 },
    ]);
    // A day before the base reads as a change below or above zero; before the series, nothing.
    expect(compareRows([one, two], '2026-01-03', '2026-01-02').map((r) => r.id)).toEqual([10, 11]);
    expect(compareRows([one, two], '2026-01-03', '2025-12-01')).toEqual([]);
  });

  it('writes signed changes', () => {
    expect(signed(12)).toBe('+12');
    expect(signed(-8)).toBe('−8');
    expect(signed(0)).toBe('0');
  });
});
