import { describe, expect, it } from 'vitest';
import { dailyMatches } from './dailyMatches.ts';
import type { DailyPoint } from './types.ts';

const point = (
  date: string,
  matches: number | null,
  source: DailyPoint['source'] = 'sync',
): DailyPoint => ({
  date,
  rating: 500,
  tierId: 3,
  divisionId: 0,
  matches,
  percentile: null,
  source,
});

describe('dailyMatches', () => {
  it('is the difference from the previous sync point, skipping Tracker points', () => {
    const points = [
      point('2026-02-01', null, 'tracker'),
      point('2026-02-02', 40),
      point('2026-02-03', null, 'tracker'),
      point('2026-02-04', 47),
      point('2026-02-05', 47),
    ];
    expect(dailyMatches(points, [])).toEqual([
      { date: '2026-02-02', matches: null },
      { date: '2026-02-04', matches: 7 },
      { date: '2026-02-05', matches: 0 },
    ]);
  });

  it('is null when either count is missing', () => {
    const points = [point('2026-02-01', 40), point('2026-02-02', null), point('2026-02-03', 50)];
    expect(dailyMatches(points, []).map((d) => d.matches)).toEqual([null, null, null]);
  });

  const marker = [{ season: 39, date: '2026-02-03' }];

  it('is null across a season change with a lower count', () => {
    const points = [point('2026-02-01', 90), point('2026-02-03', 3)];
    expect(dailyMatches(points, marker).at(-1)?.matches).toBeNull();
  });

  it('is null across a season change with a higher count', () => {
    const points = [point('2026-02-01', 3), point('2026-02-04', 12)];
    expect(dailyMatches(points, marker).at(-1)?.matches).toBeNull();
  });

  it('counts again from the sync that saw the new season', () => {
    const points = [point('2026-02-03', 3), point('2026-02-05', 12)];
    expect(dailyMatches(points, marker).at(-1)?.matches).toBe(9);
  });

  it('is null when the count went down without a marker', () => {
    const points = [point('2026-02-01', 90), point('2026-02-02', 3)];
    expect(dailyMatches(points, []).at(-1)?.matches).toBeNull();
  });
});
