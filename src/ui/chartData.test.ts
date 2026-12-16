import { describe, expect, it } from 'vitest';
import { WORKED } from '../core/analytics/fixture.ts';
import { chartSummary, maLine, seasonChartMarkers, visibleRange } from './chartData.ts';

describe('visibleRange', () => {
  it('counts back from the last point and never starts before the first', () => {
    expect(visibleRange(WORKED, '1M')).toEqual({ from: '2026-01-05', to: '2026-01-20' });
    expect(visibleRange(WORKED, 'All')).toEqual({ from: '2026-01-05', to: '2026-01-20' });
  });

  it('uses 30, 91, 182 and 365 days', () => {
    const points = [{ date: '2020-01-01' }, { date: '2026-01-20' }];
    expect(visibleRange(points, '1M')?.from).toBe('2025-12-21');
    expect(visibleRange(points, '3M')?.from).toBe('2025-10-21');
    expect(visibleRange(points, '6M')?.from).toBe('2025-07-22');
    expect(visibleRange(points, '1Y')?.from).toBe('2025-01-20');
  });

  it('is null for no points', () => {
    expect(visibleRange([], '3M')).toBeNull();
  });
});

describe('maLine', () => {
  it('drops the empty start (worked example, sma 3)', () => {
    const line = maLine(WORKED, 3);
    expect(line).toHaveLength(4);
    expect(line[0]).toEqual({ time: '2026-01-08', value: 1000 });
    expect(line[3]?.value).toBeCloseTo(1009.333, 3);
  });
});

describe('seasonChartMarkers', () => {
  it('moves a marker to the next point and drops one after the last', () => {
    const markers = seasonChartMarkers(
      [
        { season: 38, date: '2026-01-07' },
        { season: 39, date: '2026-01-21' },
      ],
      WORKED,
    );
    expect(markers).toEqual([{ time: '2026-01-08', text: 'Season 24' }]);
  });
});

describe('chartSummary', () => {
  it('describes the series in words', () => {
    expect(chartSummary('3v3', WORKED)).toContain('6 active days from 2026-01-05 to 2026-01-20');
    expect(chartSummary('3v3', [])).toBe('3v3 rating chart, no data');
  });
});
