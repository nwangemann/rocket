import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { levels, rsi, volatility } from './market.ts';
import { fan, pacePerWeek, peakOf, weeksTo } from './pace.ts';
import { gradeOf, reportCard, seasonScore } from './reportCard.ts';
import { changeSince, rivalry } from './rivalry.ts';
import { afterBigDays, weekdayOf, weekdaySplits } from './splits.ts';
import { yearReview } from './yearReview.ts';

const START = '2026-01-05'; // a Monday
const day = (n: number) => addDays(START, n);
const series = (ratings: readonly number[], step = 1) =>
  ratings.map((rating, i) => ({ date: day(i * step), rating }));
const change = (n: number, value: number) => ({ date: day(n), change: value, gapDays: 1 });

describe('rsi', () => {
  it('is null below the period, 100 when every change rose, 0 when every one fell, 50 when flat', () => {
    expect(rsi([1, 2, 3], 14)).toBeNull();
    expect(rsi(Array.from({ length: 14 }, () => 5))).toBe(100);
    expect(rsi(Array.from({ length: 14 }, () => -5))).toBe(0);
    expect(rsi(Array.from({ length: 14 }, () => 0))).toBe(50);
  });

  it('is the share of average gain, smoothed after the first period', () => {
    // Period 2: gains 4 and 0, losses 0 and 2: averages 2 and 1. Then +6: (2 + 6) / 2 = 4, 0.5.
    expect(rsi([4, -2], 2)).toBeCloseTo((100 * 2) / 3);
    expect(rsi([4, -2, 6], 2)).toBeCloseTo((100 * 4) / 4.5);
  });
});

describe('volatility', () => {
  it('compares the mean size of the recent changes with all of them', () => {
    const changes = [
      change(0, 30),
      change(1, -30),
      ...[40, 41, 42, 43, 44].map((n) => change(n, 10)),
    ];
    expect(volatility(changes, day(44))).toEqual({ recent: 10, longRun: 110 / 7 });
    expect(volatility(changes.slice(0, 6), day(44))).toBeNull();
  });
});

describe('levels', () => {
  it('finds the band with the most days below and above the current one', () => {
    // 3 days at 100, 5 at 120, 2 at 150, then back to 131 on the last day.
    const points = series([100, 100, 100, 120, 120, 120, 120, 120, 150, 150, 131]);
    expect(levels(points)).toEqual({
      support: { from: 120, to: 129, days: 5 },
      resistance: { from: 150, to: 159, days: 2 },
    });
    expect(levels(series([100]))).toEqual({ support: null, resistance: null });
  });
});

describe('splits', () => {
  it('knows the weekday of a date, Monday first', () => {
    expect(weekdayOf('2026-01-05')).toBe(0);
    expect(weekdayOf('2026-01-11')).toBe(6);
  });

  it('averages the changes of each weekday with at least three days', () => {
    const changes = [0, 7, 14].map((n) => change(n, 6)).concat([1, 8].map((n) => change(n, -4)));
    expect(weekdaySplits(changes)).toEqual([{ weekday: 0, days: 3, average: 6 }]);
  });

  it('averages the day after a big rise and after a big fall', () => {
    const values = [25, -5, 20, 1, 30, 4, -20, 9, -25, 3, -40];
    const result = afterBigDays(values.map((v, i) => change(i, v)));
    expect(result.afterRise).toEqual({ days: 3, average: 0 });
    // Only two falls have a day after them.
    expect(result.afterFall).toBeNull();
  });
});

describe('rivalry', () => {
  it('gives the gap now, 30 days before and at its widest, carrying ratings forward', () => {
    const a = [
      { date: day(0), rating: 1000 },
      { date: day(40), rating: 1100 },
    ];
    const b = [
      { date: day(5), rating: 900 },
      { date: day(20), rating: 1050 },
    ];
    expect(rivalry(a, b)).toEqual({ now: 50, before: 100, widest: { gap: 100, date: day(5) } });
    expect(rivalry(a, [])).toBeNull();
  });

  it('measures a change from the rating going into a day', () => {
    const points = series([1000, 1010, 1040]);
    expect(changeSince(points, day(1))).toBe(40);
    expect(changeSince(points, day(-5))).toBe(40);
    expect(changeSince([], day(0))).toBeNull();
  });
});

describe('pace', () => {
  // 60 days rising 2 a day.
  const points = series(Array.from({ length: 61 }, (_, i) => 1000 + 2 * i));

  it('is the change over the last 30 days as a week', () => {
    expect(pacePerWeek(points)).toBeCloseTo(14);
    expect(pacePerWeek(points.slice(0, 20))).toBeNull();
  });

  it('takes the quartiles of every past 28-day stretch', () => {
    expect(fan(points)).toEqual({ low: 56, middle: 56, high: 56, samples: 33 });
    expect(fan(points.slice(0, 30))).toBeNull();
  });

  it('counts whole weeks to a target, and finds the peak', () => {
    expect(weeksTo(1000, 1030, 14)).toBe(3);
    expect(weeksTo(1000, 1030, -2)).toBeNull();
    expect(weeksTo(1000, 990, 14)).toBeNull();
    expect(peakOf(series([10, 30, 30, 20]))).toEqual({ rating: 30, date: day(1) });
  });
});

const seasonRow = (
  season: number,
  playlistId: number,
  rating: number | null,
  matchesPlayed = 100,
) => ({
  season,
  playlistId,
  rating,
  matchesPlayed,
  seasonPeak: rating,
});

describe('reportCard', () => {
  it('scores the change, the matches and the hold on the peak', () => {
    // 50 + 80 / 4 + 100 / 20 + 10 = 85.
    expect(
      seasonScore({ playlistId: 11, rating: 1080, peak: 1085, matches: 100, previous: 1000 }),
    ).toBe(85);
    // The change is held to 30 either way, and no earlier season counts as no change.
    expect(
      seasonScore({ playlistId: 11, rating: 600, peak: 900, matches: 0, previous: 1000 }),
    ).toBe(20);
    expect(
      seasonScore({ playlistId: 11, rating: 600, peak: null, matches: null, previous: null }),
    ).toBe(50);
    expect([85, 70, 55, 40, 39].map(gradeOf)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('lists the playlists played in the season against the one before', () => {
    const card = reportCard(
      [
        seasonRow(38, 11, 1000),
        seasonRow(39, 11, 1080),
        seasonRow(39, 13, 900, 0),
        seasonRow(39, 10, 700),
      ],
      39,
    );
    expect(card.map((l) => [l.playlistId, l.change, l.grade])).toEqual([
      [11, 80, 'A'],
      [10, null, 'C'],
    ]);
  });
});

describe('yearReview', () => {
  it('sums each month, and finds the best, the worst, the longest rise and new tiers', () => {
    const points = [
      { date: '2025-01-01', rating: 900, tierId: 10 }, // before the year
      { date: '2026-01-10', rating: 950, tierId: 11 },
      { date: '2026-01-20', rating: 960, tierId: 11 },
      { date: '2026-02-03', rating: 940, tierId: 10 },
      { date: '2026-03-01', rating: 990, tierId: 12 },
      { date: '2026-03-02', rating: 1000, tierId: 13 },
    ];
    expect(yearReview(points)).toEqual({
      from: '2025-03-03',
      to: '2026-03-02',
      days: 5,
      change: 100,
      months: [
        { month: '2026-01', change: 60, days: 2 },
        { month: '2026-02', change: -20, days: 1 },
        { month: '2026-03', change: 60, days: 2 },
      ],
      best: { month: '2026-01', change: 60, days: 2 },
      worst: { month: '2026-02', change: -20, days: 1 },
      longestRise: { length: 2, to: '2026-01-20' },
      tiersReached: [11, 12, 13],
    });
    expect(yearReview([])).toBeNull();
  });
});
