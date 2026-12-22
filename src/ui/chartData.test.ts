import { describe, expect, it } from 'vitest';
import { WORKED } from '../core/analytics/fixture.ts';
import type { DayResult } from '../core/api/types.ts';
import {
  winRateLine,
  winRateText,
  bandLines,
  candleData,
  changeLine,
  chartSummary,
  drawdownLine,
  maLine,
  matchesLine,
  percentileLine,
  floorSteps,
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

const on = (...dates: string[]) => dates.map((date) => ({ ...WORKED[0]!, date }));
const gaps = (line: { time: string; gap?: true }[]) => line.filter((p) => p.gap).map((p) => p.time);

describe('averages over a long gap', () => {
  it('breaks after more than 14 days without a point, not after 14', () => {
    expect(gaps(maLine(on('2026-01-01', '2026-01-15', '2026-01-30'), 1))).toEqual(['2026-01-15']);
  });

  it('still counts active days across the gap', () => {
    expect(maLine(on('2026-01-01', '2026-02-01', '2026-02-02'), 3)).toHaveLength(1);
  });

  it('takes the last value in each candle and breaks between candles', () => {
    const line = maLine(WORKED, 3, 'week');
    expect(line.map((p) => p.time)).toEqual(['2026-01-05', '2026-01-12', '2026-01-19']);
    expect(line.at(-1)?.value).toBeCloseTo(1009.333, 3);
    expect(gaps(line)).toEqual([]);
    expect(gaps(maLine(on('2026-01-05', '2026-01-28', '2026-02-02'), 1, 'month'))).toEqual([]);
    expect(gaps(maLine(on('2026-01-31', '2026-02-02', '2026-02-20'), 1, 'month'))).toEqual([
      '2026-01-01',
    ]);
  });
});

describe('floorSteps', () => {
  const floors = [{ tierId: 15, rating: 1000 }];
  const seasons = [
    { season: null, from: '2026-01-05', floors },
    { season: 38, from: '2026-01-12', floors: [] },
    { season: 39, from: '2026-01-13', floors },
  ];

  it('starts the first season at the left edge and the others on their first drawn day', () => {
    const days = ['2026-01-05', '2026-01-12', '2026-01-14'];
    expect(floorSteps(seasons, days, 'line').map((s) => s.time)).toEqual([
      null,
      '2026-01-12',
      '2026-01-14',
    ]);
  });

  it('puts a season on the candle that holds its first day; the later of two wins', () => {
    const weeks = ['2026-01-05', '2026-01-12'];
    const steps = floorSteps(seasons, weeks, 'week');
    expect(steps.map((s) => s.time)).toEqual([null, '2026-01-12']);
    expect(steps[1]?.floors).toBe(floors);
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

describe('indicator series', () => {
  const [a, b, c, d] = on('2026-01-01', '2026-01-02', '2026-01-05', '2026-01-06');
  const synced = (point: typeof a, matches: number | null, percentile: number | null) => ({
    ...point!,
    source: 'sync' as const,
    matches,
    percentile,
  });
  const points = [a!, synced(b, 10, 62.5), synced(c, 14, null), synced(d, 15, 63)];

  it('counts matches between syncs and leaves the unknown ones out', () => {
    expect(matchesLine(points, [])).toEqual([
      { time: '2026-01-05', value: 4 },
      { time: '2026-01-06', value: 1 },
    ]);
    expect(matchesLine(points, [{ season: 2, date: '2026-01-06' }])).toEqual([
      { time: '2026-01-05', value: 4 },
    ]);
  });

  it('gives the change of every point after the first', () => {
    expect(changeLine(WORKED).map((p) => p.value)).toEqual(
      WORKED.slice(1).map((p, i) => p.rating - WORKED[i]!.rating),
    );
  });

  it('has the raw percentile of the syncs that carry one', () => {
    expect(percentileLine(points)).toEqual([
      { time: '2026-01-02', value: 62.5 },
      { time: '2026-01-06', value: 63 },
    ]);
  });
});

const day = (
  date: string,
  wins: number,
  losses: number,
  source: DayResult['source'],
): DayResult => ({
  date,
  wins,
  losses,
  source,
  known: source === 'estimated' ? 0 : wins + losses,
});

describe('winRateLine', () => {
  it('needs 20 matches in the 30 days up to a sync point', () => {
    const results = [
      day('2026-03-01', 6, 4, 'matches'),
      day('2026-03-10', 5, 4, 'lifetime'),
      day('2026-03-20', 1, 0, 'matches'),
    ];
    expect(winRateLine(results)).toEqual([
      { time: '2026-03-20', value: 60, matches: 20, estimated: false },
    ]);
  });

  it('drops intervals that ended 30 days or more before, and marks an estimated window', () => {
    const results = [
      day('2026-03-01', 20, 0, 'matches'),
      day('2026-03-15', 3, 7, 'estimated'),
      day('2026-03-31', 7, 3, 'matches'),
    ];
    const line = winRateLine(results);
    expect(line.map((p) => [p.time, p.value, p.estimated])).toEqual([
      ['2026-03-01', 100, false],
      ['2026-03-15', 77, true],
      ['2026-03-31', 50, true],
    ]);
    expect(winRateText(line, '2026-03-31')).toBe('Win rate 50% over 20 matches, estimated');
    expect(winRateText(line, '2026-03-01')).toBe('Win rate 100% over 20 matches');
    expect(winRateText(line, '2026-03-02')).toBeNull();
  });

  it('counts a day with no matches toward nothing', () => {
    expect(winRateLine([day('2026-03-01', 0, 0, 'none')])).toEqual([]);
  });
});
