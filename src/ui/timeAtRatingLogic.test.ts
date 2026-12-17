import { describe, expect, it } from 'vitest';
import { calendarAxis, datesToLogical } from './calendarAxis.ts';
import {
  histogramBars,
  HISTOGRAM_SHARE,
  pointsShown,
  shownDays,
  tierShareRows,
  tierShareText,
} from './timeAtRatingLogic.ts';

describe('shownDays', () => {
  it('reads back the days a range shows, on a day axis and a week axis', () => {
    const days = calendarAxis('2026-01-01', '2026-03-31', 'line');
    expect(shownDays(days, datesToLogical(days, '2026-01-05', '2026-02-10'))).toEqual({
      from: '2026-01-05',
      to: '2026-02-10',
    });
    const weeks = calendarAxis('2026-01-01', '2026-03-31', 'week');
    const shown = shownDays(weeks, datesToLogical(weeks, '2026-01-05', '2026-02-15'));
    expect(shown.from <= '2026-01-05').toBe(true);
    expect(shown.to >= '2026-02-15').toBe(true);
  });
});

describe('pointsShown', () => {
  const points = [
    { date: '2026-01-01', rating: 1000 },
    { date: '2026-01-05', rating: 1010 },
    { date: '2026-01-09', rating: 1020 },
  ];
  it('keeps the points inside the days, or all before the chart has a range', () => {
    expect(pointsShown(points, { from: '2026-01-02', to: '2026-01-09' })).toHaveLength(2);
    expect(pointsShown(points, null)).toHaveLength(3);
  });
});

describe('histogramBars', () => {
  it('gives the longest band the set share of the width', () => {
    const bars = histogramBars(
      [
        { band: 1000, days: 4 },
        { band: 1010, days: 1 },
      ],
      1000,
    );
    expect(bars).toEqual([
      { low: 1000, high: 1010, length: 1000 * HISTOGRAM_SHARE },
      { low: 1010, high: 1020, length: (1000 * HISTOGRAM_SHARE) / 4 },
    ]);
    expect(histogramBars([], 1000)).toEqual([]);
  });
});

describe('tier share text', () => {
  it('names each tier with its share and leaves out a zero share', () => {
    const rows = tierShareRows([
      { tierId: 15, days: 30, share: 60 },
      { tierId: 14, days: 20, share: 40 },
      { tierId: 13, days: 0, share: 0 },
    ]);
    expect(tierShareText(rows)).toBe('Diamond III 60%, Diamond II 40%');
  });
});
