import { describe, expect, it } from 'vitest';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { WORKED } from '../core/analytics/fixture.ts';
import { candleData } from './chartData.ts';
import {
  dayText,
  indicatorTarget,
  mainTarget,
  readSlot,
  snapPoint,
  tooltipFor,
  trendBy,
} from './crosshair.ts';

describe('snapPoint', () => {
  it('takes the nearest point, the earlier on a tie, and the last past the end', () => {
    expect(snapPoint(WORKED, '2026-01-09')?.date).toBe('2026-01-08');
    expect(snapPoint(WORKED, '2026-01-10')?.date).toBe('2026-01-08');
    expect(snapPoint(WORKED, '2026-01-11')?.date).toBe('2026-01-12');
    expect(snapPoint(WORKED, '2026-01-08')?.date).toBe('2026-01-08');
    expect(snapPoint(WORKED, '2026-02-01')?.date).toBe('2026-01-20');
    expect(snapPoint([], '2026-01-01')).toBeUndefined();
  });
});

describe('targets', () => {
  it('puts the main crosshair on the point, or on the candle holding the day', () => {
    const { bars } = candleData(WORKED, 'week');
    expect(mainTarget(WORKED, bars, 'line', '2026-01-12')).toEqual({
      time: '2026-01-12',
      price: 1000,
    });
    expect(mainTarget(WORKED, bars, 'week', '2026-01-14')).toEqual({
      time: '2026-01-12',
      price: 1018,
    });
  });

  it('puts the indicator crosshair on the value nearest to the day, among its own days', () => {
    const line = [
      { time: '2026-01-08', value: -18 },
      { time: '2026-01-12', value: -9 },
    ];
    expect(indicatorTarget(line, '2026-01-08')).toEqual({ time: '2026-01-08', price: -18 });
    expect(indicatorTarget(line, '2026-01-11')).toEqual({ time: '2026-01-12', price: -9 });
    // None is drawn for a day outside the values: the nearest one would be another time.
    expect(indicatorTarget(line, '2026-01-07')).toBeNull();
    expect(indicatorTarget(line, '2026-01-20')).toBeNull();
    expect(indicatorTarget([], '2026-01-08')).toBeNull();
  });
});

describe('readSlot', () => {
  it('reads the nearest point over an empty day', () => {
    expect(readSlot(WORKED, [], 'line', '2026-01-11')).toEqual({
      date: '2026-01-12',
      time: '2026-01-12',
      price: 1000,
    });
    expect(readSlot([], [], 'line', '2026-01-11')).toBeNull();
  });

  it('reads the nearest candle over an empty month, the earlier on a tie', () => {
    const points = [
      { ...WORKED[0]!, date: '2026-01-20' },
      { ...WORKED[1]!, date: '2026-03-04' },
    ];
    const { bars } = candleData(points, 'month');
    expect(readSlot(points, bars, 'month', '2026-02-01')).toMatchObject({
      date: '2026-01-20',
      time: '2026-01-01',
    });
    expect(readSlot(points, bars, 'month', '2026-03-01')?.date).toBe('2026-03-04');
  });
});

describe('tooltipFor', () => {
  it('gives date, rating, change from the previous point and rank (worked example)', () => {
    const tip = tooltipFor(WORKED, 'line', '2026-01-08');
    expect(tip).toMatchObject({
      title: 'Thu 8 Jan 2026',
      rating: 991,
      change: -18,
      changeText: '−18',
      tone: 'down',
    });
    expect(tip?.rank).toMatch(/^Diamond/);
    expect(tooltipFor(WORKED, 'line', '2026-01-05')?.changeText).toBe('first point');
  });

  it('describes the candle in the candle modes (worked example, week of 12 Jan)', () => {
    const tip = tooltipFor(WORKED, 'week', '2026-01-14');
    expect(tip).toMatchObject({
      title: 'Week of 12 Jan 2026',
      rating: 1018,
      change: 27,
      range: { high: 1018, low: 991 },
    });
  });
});

describe('dayText', () => {
  it('names the weekday from the date alone', () => {
    expect(dayText('2026-01-05')).toBe('Mon 5 Jan 2026');
    expect(dayText('2026-01-05', false)).toBe('5 Jan 2026');
  });
});

describe('tooltip events', () => {
  it('names the rank changes and highs of the day, or of the candle', () => {
    const events = rankEvents(WORKED);
    expect(tooltipFor(WORKED, 'line', '2026-01-14', events)?.events).toEqual([
      'Rank up',
      'New high',
    ]);
    expect(tooltipFor(WORKED, 'line', '2026-01-20', events)?.events).toEqual([]);
    expect(tooltipFor(WORKED, 'week', '2026-01-05', events)?.events).toEqual([
      'Rank down',
      'New high',
    ]);
  });
});

describe('trendBy', () => {
  it('looks forward or back, clamped to the series (worked example)', () => {
    expect(trendBy(WORKED, '2026-01-08', 2)).toBe(1);
    expect(trendBy(WORKED, '2026-01-14', 2)).toBe(-1);
    expect(trendBy(WORKED, '2026-01-14', -2)).toBe(-1);
    expect(trendBy(WORKED, '2026-01-20', 2)).toBe(0);
    expect(trendBy([], '2026-01-20', 2)).toBe(0);
  });
});
