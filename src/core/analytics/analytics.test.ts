import { describe, expect, it } from 'vitest';
import { bollinger } from './bollinger.ts';
import { candles } from './candles.ts';
import { addDays, daysBetween, isoWeekStart, monthStart } from './dates.ts';
import { dailyChanges } from './dailyChanges.ts';
import { drawdown } from './drawdown.ts';
import { ema } from './ema.ts';
import { series, WORKED } from './fixture.ts';
import { periodDelta } from './periodDelta.ts';
import { rankEvents } from './rankEvents.ts';
import { records } from './records.ts';
import { relative } from './relative.ts';
import { sma } from './sma.ts';
import { tierFloors } from './tierFloors.ts';
import { tierProgress } from './tierProgress.ts';

describe('dates', () => {
  it('adds days across month and year ends', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2026-01-20', -30)).toBe('2025-12-21');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2026-01-14', '2026-01-20')).toBe(6);
    expect(daysBetween('2026-01-20', '2026-01-14')).toBe(-6);
  });

  it('finds the Monday of the ISO week', () => {
    expect(isoWeekStart('2026-01-05')).toBe('2026-01-05'); // Monday
    expect(isoWeekStart('2026-01-11')).toBe('2026-01-05'); // Sunday
    expect(isoWeekStart('2026-01-01')).toBe('2025-12-29'); // Thursday, previous year
  });

  it('finds the first of the month', () => {
    expect(monthStart('2026-02-17')).toBe('2026-02-01');
  });

  it('rejects a malformed date', () => {
    expect(() => addDays('2026-1-5', 1)).toThrow(RangeError);
  });
});

describe('periodDelta (worked example)', () => {
  it('7 days as of 2026-01-20 starts at 2026-01-12', () => {
    const r = periodDelta(WORKED, 7, '2026-01-20');
    expect(r).toMatchObject({ delta: 10, partial: false });
    expect(r?.from).toMatchObject({ date: '2026-01-12', rating: 1000 });
    expect(r?.to).toMatchObject({ date: '2026-01-20', rating: 1010 });
  });

  it('30 days has no start point, so the first point stands in, partial', () => {
    const r = periodDelta(WORKED, 30, '2026-01-20');
    expect(r).toMatchObject({ delta: 10, partial: true });
    expect(r?.from).toMatchObject({ date: '2026-01-05', rating: 1000 });
  });

  it('all runs from the first point to the last', () => {
    expect(periodDelta(WORKED, 'all', '2026-01-20')).toMatchObject({ delta: 10, partial: false });
  });

  it('ends at the last point at or before asOf', () => {
    const r = periodDelta(WORKED, 7, '2026-01-13');
    expect(r?.to).toMatchObject({ date: '2026-01-12' });
    expect(r?.from).toMatchObject({ date: '2026-01-06' });
    expect(r?.delta).toBe(-9);
  });

  it('is null for an empty series or one that starts after asOf', () => {
    expect(periodDelta([], 7, '2026-01-20')).toBeNull();
    expect(periodDelta(WORKED, 7, '2026-01-01')).toBeNull();
  });

  it('is zero for one point, partial only when the period reaches before it', () => {
    const one = series([['2026-01-05', 1000]]);
    expect(periodDelta(one, 7, '2026-01-08')).toMatchObject({ delta: 0, partial: true });
    expect(periodDelta(one, 7, '2026-01-20')).toMatchObject({ delta: 0, partial: false });
  });
});

describe('candles (worked example)', () => {
  it('builds weekly candles', () => {
    expect(candles(WORKED, 'week')).toEqual([
      { time: '2026-01-05', open: 1000, high: 1009, low: 991, close: 991, activeDays: 3 },
      { time: '2026-01-12', open: 991, high: 1018, low: 991, close: 1018, activeDays: 2 },
      { time: '2026-01-19', open: 1018, high: 1018, low: 1010, close: 1010, activeDays: 1 },
    ]);
  });

  it('builds one monthly candle', () => {
    expect(candles(WORKED, 'month')).toEqual([
      { time: '2026-01-01', open: 1000, high: 1018, low: 991, close: 1010, activeDays: 6 },
    ]);
  });

  it('is empty for an empty series', () => {
    expect(candles([], 'week')).toEqual([]);
    expect(candles([], 'month')).toEqual([]);
  });

  it('one point makes one candle opening at its own rating', () => {
    expect(candles(series([['2026-01-07', 900]]), 'week')).toEqual([
      { time: '2026-01-05', open: 900, high: 900, low: 900, close: 900, activeDays: 1 },
    ]);
  });

  it('splits at a month boundary, opening at the previous close', () => {
    const s = series([
      ['2026-01-30', 1000],
      ['2026-01-31', 1010],
      ['2026-02-01', 1005],
      ['2026-02-02', 1020],
    ]);
    expect(candles(s, 'month')).toEqual([
      { time: '2026-01-01', open: 1000, high: 1010, low: 1000, close: 1010, activeDays: 2 },
      { time: '2026-02-01', open: 1010, high: 1020, low: 1005, close: 1020, activeDays: 2 },
    ]);
  });

  it('puts a Sunday and the next Monday in different weeks', () => {
    const s = series([
      ['2026-01-11', 1000], // Sunday
      ['2026-01-12', 1010], // Monday
    ]);
    expect(candles(s, 'week').map((c) => c.time)).toEqual(['2026-01-05', '2026-01-12']);
  });

  it('omits empty buckets and still opens at the previous close', () => {
    const s = series([
      ['2026-01-05', 1000],
      ['2026-01-27', 1040],
    ]);
    const weekly = candles(s, 'week');
    expect(weekly.map((c) => c.time)).toEqual(['2026-01-05', '2026-01-26']);
    expect(weekly[1]).toMatchObject({ open: 1000, high: 1040, low: 1000, close: 1040 });
  });

  it('takes the week of a date at the start of a year from the year before', () => {
    expect(candles(series([['2026-01-01', 900]]), 'week')[0]?.time).toBe('2025-12-29');
  });
});

describe('moving averages and bands (worked example)', () => {
  it('sma(3)', () => {
    const out = sma(WORKED, 3);
    expect(out.slice(0, 2)).toEqual([null, null]);
    expect(out[2]).toBe(1000);
    expect(out[3]).toBe(1000);
    expect(out[4]).toBe(1003);
    expect(out[5]).toBeCloseTo(1009.3333333, 6);
  });

  it('ema(3)', () => {
    const out = ema(WORKED, 3);
    expect(out).toEqual([1000, 1004.5, 997.75, 998.875, 1008.4375, 1009.21875]);
  });

  it('bollinger(3, 2) at the last point', () => {
    const out = bollinger(WORKED, 3, 2);
    expect(out.slice(0, 2)).toEqual([null, null]);
    const last = out[5];
    expect(last?.mean).toBeCloseTo(1009.3333, 4);
    expect(last?.upper).toBeCloseTo(1024.06, 2);
    expect(last?.lower).toBeCloseTo(994.61, 2);
  });

  it('bollinger defaults to n = 20, k = 2', () => {
    const flat = series(Array.from({ length: 20 }, (_, i) => [addDays('2026-01-01', i), 1000]));
    const out = bollinger(flat);
    expect(out[18]).toBeNull();
    expect(out[19]).toEqual({ mean: 1000, upper: 1000, lower: 1000 });
  });

  it('handles empty and short series', () => {
    expect(sma([], 3)).toEqual([]);
    expect(ema([], 3)).toEqual([]);
    expect(bollinger([], 3)).toEqual([]);
    expect(sma(series([['2026-01-05', 5]]), 3)).toEqual([null]);
    expect(ema(series([['2026-01-05', 5]]), 3)).toEqual([5]);
  });

  it('rejects a window that is not a positive integer', () => {
    expect(() => sma(WORKED, 0)).toThrow(RangeError);
    expect(() => ema(WORKED, 1.5)).toThrow(RangeError);
    expect(() => bollinger(WORKED, -1)).toThrow(RangeError);
  });
});

describe('drawdown (worked example)', () => {
  const result = drawdown(WORKED);

  it('has dd 0, 0, -18, -9, 0, -8 per point', () => {
    expect(result.points.map((p) => p.dd)).toEqual([0, 0, -18, -9, 0, -8]);
    expect(result.points.map((p) => p.peak)).toEqual([1000, 1009, 1009, 1009, 1018, 1018]);
  });

  it('summarises the series', () => {
    expect(result.summary).toEqual({
      maxDrawdown: -18,
      maxDrawdownDate: '2026-01-08',
      current: -8,
      peakRating: 1018,
      peakDate: '2026-01-14',
      daysSincePeak: 6,
    });
  });

  it('uses the first date the final peak was reached', () => {
    const s = series([
      ['2026-01-01', 1000],
      ['2026-01-02', 990],
      ['2026-01-03', 1000],
    ]);
    expect(drawdown(s).summary).toMatchObject({ peakDate: '2026-01-01', daysSincePeak: 2 });
  });

  it('is empty for an empty series and trivial for one point', () => {
    expect(drawdown([])).toEqual({ points: [], summary: null });
    expect(drawdown(series([['2026-01-05', 1000]])).summary).toEqual({
      maxDrawdown: 0,
      maxDrawdownDate: '2026-01-05',
      current: 0,
      peakRating: 1000,
      peakDate: '2026-01-05',
      daysSincePeak: 0,
    });
  });
});

describe('tierFloors (worked example)', () => {
  it('gives the lowest rating seen in each tier, ascending by tier', () => {
    expect(tierFloors(WORKED)).toEqual([
      { tierId: 14, rating: 991 },
      { tierId: 15, rating: 1000 },
    ]);
  });

  it('skips points with no tier and handles an empty series', () => {
    expect(tierFloors(series([['2026-01-05', 1000]]))).toEqual([]);
    expect(tierFloors([])).toEqual([]);
  });
});

describe('tierProgress (worked example floors: tier 14 at 991, tier 15 at 1000)', () => {
  const floors = tierFloors(WORKED);

  it('is the share of the way from this tier floor to the next', () => {
    expect(tierProgress(991, 14, floors)).toBe(0);
    expect(tierProgress(995, 14, floors)).toBeCloseTo(4 / 9, 10);
    expect(tierProgress(1000, 14, floors)).toBe(1);
  });

  it('is held between 0 and 1', () => {
    expect(tierProgress(980, 14, floors)).toBe(0);
    expect(tierProgress(1018, 14, floors)).toBe(1);
  });

  it('is null when either floor is unknown', () => {
    expect(tierProgress(1010, 15, floors)).toBeNull();
    expect(tierProgress(1010, 13, floors)).toBeNull();
    expect(tierProgress(1010, 15, [])).toBeNull();
  });
});

describe('rankEvents (worked example, design section 13)', () => {
  it('finds the highs, the rank drop and the two promotions', () => {
    expect(rankEvents(WORKED)).toEqual([
      { date: '2026-01-06', kind: 'high', tierId: 15, divisionId: 0 },
      { date: '2026-01-08', kind: 'down', tierId: 14, divisionId: 3 },
      { date: '2026-01-12', kind: 'up', tierId: 15, divisionId: 0 },
      { date: '2026-01-14', kind: 'up', tierId: 15, divisionId: 1 },
      { date: '2026-01-14', kind: 'high', tierId: 15, divisionId: 1 },
    ]);
  });

  it('emits nothing for the first point alone, an empty series or points without a rank', () => {
    expect(rankEvents(WORKED.slice(0, 1))).toEqual([]);
    expect(rankEvents([])).toEqual([]);
    expect(
      rankEvents(
        series([
          ['2026-01-05', 1000],
          ['2026-01-06', 1010],
        ]),
      ),
    ).toEqual([{ date: '2026-01-06', kind: 'high', tierId: null, divisionId: null }]);
  });

  it('does not call an equal rating a new high', () => {
    const flat = WORKED.map((p, i) => ({ ...p, rating: i === 1 ? 1000 : p.rating }));
    expect(rankEvents(flat.slice(0, 2))).toEqual([]);
  });
});

describe('dailyChanges (worked example)', () => {
  it('gives the change and the gap in days for every point after the first', () => {
    expect(dailyChanges(WORKED)).toEqual([
      { date: '2026-01-06', change: 9, gapDays: 1 },
      { date: '2026-01-08', change: -18, gapDays: 2 },
      { date: '2026-01-12', change: 9, gapDays: 4 },
      { date: '2026-01-14', change: 18, gapDays: 2 },
      { date: '2026-01-20', change: -8, gapDays: 6 },
    ]);
  });

  it('is empty for fewer than two points', () => {
    expect(dailyChanges([])).toEqual([]);
    expect(dailyChanges(WORKED.slice(0, 1))).toEqual([]);
  });
});

describe('relative (worked example)', () => {
  it('measures from the first point on the start day', () => {
    expect(relative(WORKED, '2026-01-05')).toEqual([
      { date: '2026-01-05', value: 0 },
      { date: '2026-01-06', value: 9 },
      { date: '2026-01-08', value: -9 },
      { date: '2026-01-12', value: 0 },
      { date: '2026-01-14', value: 18 },
      { date: '2026-01-20', value: 10 },
    ]);
  });

  it('starts at the first point at or after a day with no point', () => {
    // 2026-01-07 has no point: the base is 2026-01-08 (991).
    expect(relative(WORKED, '2026-01-07')).toEqual([
      { date: '2026-01-08', value: 0 },
      { date: '2026-01-12', value: 9 },
      { date: '2026-01-14', value: 27 },
      { date: '2026-01-20', value: 19 },
    ]);
  });

  it('starts at the first point when the day is before the series, and is empty after it', () => {
    expect(relative(WORKED, '2025-12-01')).toEqual(relative(WORKED, '2026-01-05'));
    expect(relative(WORKED, '2026-02-01')).toEqual([]);
    expect(relative([], '2026-01-05')).toEqual([]);
  });
});

describe('records (worked example)', () => {
  it('finds the five records', () => {
    expect(records(WORKED)).toEqual({
      bestDay: { date: '2026-01-14', change: 18, gapDays: 2 },
      worstDay: { date: '2026-01-08', change: -18, gapDays: 2 },
      longestRise: { length: 2, from: '2026-01-12', to: '2026-01-14' },
      deepestDrawdown: {
        depth: -18,
        date: '2026-01-08',
        recoveredOn: '2026-01-14',
        recoveryDays: 6,
      },
      highest: { rating: 1018, date: '2026-01-14' },
    });
  });

  it('has no best day, run or drawdown in a series that only falls or is flat', () => {
    const falling = series([
      ['2026-01-01', 10],
      ['2026-01-02', 8],
      ['2026-01-03', 8],
    ]);
    const result = records(falling);
    expect(result.bestDay).toBeNull();
    expect(result.longestRise).toBeNull();
    expect(result.worstDay).toEqual({ date: '2026-01-02', change: -2, gapDays: 1 });
    expect(result.highest).toEqual({ rating: 10, date: '2026-01-01' });
    // Still down at the end: the dip has no recovery yet.
    expect(result.deepestDrawdown).toEqual({
      depth: -2,
      date: '2026-01-02',
      recoveredOn: null,
      recoveryDays: null,
    });
  });

  it('is empty or nearly so for no points and for one point', () => {
    expect(records([])).toEqual({
      bestDay: null,
      worstDay: null,
      longestRise: null,
      deepestDrawdown: null,
      highest: null,
    });
    expect(records(WORKED.slice(0, 1)).highest).toEqual({ rating: 1000, date: '2026-01-05' });
    expect(records(WORKED.slice(0, 1)).bestDay).toBeNull();
  });

  it('picks the earlier of two equal rises', () => {
    const tie = series([
      ['2026-01-01', 10],
      ['2026-01-02', 15],
      ['2026-01-03', 12],
      ['2026-01-04', 17],
    ]);
    expect(records(tie).bestDay?.date).toBe('2026-01-02');
  });
});
