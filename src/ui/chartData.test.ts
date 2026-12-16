import { describe, expect, it } from 'vitest';
import { WORKED } from '../core/analytics/fixture.ts';
import {
  bandLines,
  candleData,
  chartSummary,
  drawdownLine,
  maLine,
  seasonCandleMarkers,
  seasonChartMarkers,
  visibleRange,
} from './chartData.ts';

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

  it('is null for no points, and for no range (the window was set by hand)', () => {
    expect(visibleRange([], '3M')).toBeNull();
    expect(visibleRange(WORKED, null)).toBeNull();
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

describe('candleData', () => {
  it('gives the weekly candles and active days of the worked example', () => {
    const { bars, activity } = candleData(WORKED, 'week');
    expect(bars[0]).toEqual({ time: '2026-01-05', open: 1000, high: 1009, low: 991, close: 991 });
    expect(activity.map((a) => a.value)).toEqual([3, 2, 1]);
  });

  it('gives one monthly candle', () => {
    const { bars, activity } = candleData(WORKED, 'month');
    expect(bars).toEqual([{ time: '2026-01-01', open: 1000, high: 1018, low: 991, close: 1010 }]);
    expect(activity).toEqual([{ time: '2026-01-01', value: 6 }]);
  });
});

describe('seasonCandleMarkers', () => {
  it('sits on the candle that holds the date', () => {
    const bars = [{ time: '2026-01-05' }, { time: '2026-01-12' }];
    expect(
      seasonCandleMarkers(
        [
          { season: 38, date: '2026-01-14' },
          { season: 39, date: '2025-12-01' },
        ],
        bars,
      ),
    ).toEqual([{ time: '2026-01-12', text: 'Season 24' }]);
  });
});

describe('bandLines', () => {
  it('is empty until 20 points exist', () => {
    expect(bandLines(WORKED).upper).toEqual([]);
  });
});

describe('drawdownLine', () => {
  it('is zero or below (worked example)', () => {
    expect(drawdownLine(WORKED).map((p) => p.value)).toEqual([0, 0, -18, -9, 0, -8]);
  });
});
