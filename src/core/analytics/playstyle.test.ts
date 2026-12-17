import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import {
  type CleanInterval,
  medianSplit,
  playstyle,
  radar,
  ratesOf,
  recentOf,
  trends,
} from './playstyle.ts';

const counts = (c: Partial<CleanInterval['counts']>): CleanInterval['counts'] => ({
  goals: null,
  assists: null,
  saves: null,
  shots: null,
  mvps: null,
  ...c,
});

const interval = (
  date: string,
  matches: number,
  change: number,
  c: Partial<CleanInterval['counts']>,
): CleanInterval => ({ date, playlistId: 13, matches, change, counts: counts(c) });

describe('ratesOf', () => {
  it('takes sum over sum: goals 3 in 4 and 5 in 6 is 0.8, not 0.79', () => {
    const r = ratesOf([
      interval('2026-01-01', 4, 10, { goals: 3, shots: 10 }),
      interval('2026-01-02', 6, -4, { goals: 5, shots: 10 }),
    ]);
    expect(r.rates.goals).toBe(0.8);
    expect(r.rates.shots).toBe(2);
    expect(r.rates.shooting).toBe(0.4);
    expect(r.change).toBe(0.6);
    expect(r.intervals).toBe(2);
  });

  it('counts a stat only over the intervals where it is known', () => {
    const r = ratesOf([
      interval('2026-01-01', 4, 0, { goals: 2, saves: 4 }),
      interval('2026-01-02', 6, 0, { goals: 4 }),
    ]);
    expect(r.rates.goals).toBe(0.6);
    expect(r.rates.saves).toBe(1);
    expect(r.rates.assists).toBeNull();
    expect(r.rates.shooting).toBeNull();
  });

  it('is empty with no intervals', () => {
    const r = ratesOf([]);
    expect(r.change).toBeNull();
    expect(r.rates.goals).toBeNull();
  });
});

describe('recentOf', () => {
  it('keeps the intervals ending in the 30 days up to the latest date', () => {
    const list = [
      interval('2026-01-01', 1, 0, {}),
      interval('2026-01-02', 1, 0, {}),
      interval('2026-01-31', 1, 0, {}),
    ];
    expect(recentOf(list, '2026-01-31').map((i) => i.date)).toEqual(['2026-01-02', '2026-01-31']);
  });
});

describe('radar', () => {
  it('gives recent over long-run, clamped to 2, and leaves out a long-run of 0', () => {
    const longRun = ratesOf([interval('2026-01-01', 10, 0, { goals: 5, saves: 2, mvps: 0 })]);
    const recent = ratesOf([interval('2026-01-01', 2, 0, { goals: 2, saves: 2, mvps: 1 })]);
    expect(radar(longRun, recent, true)).toEqual([
      { axis: 'goals', longRun: 0.5, recent: 1, ratio: 2 },
      { axis: 'saves', longRun: 0.2, recent: 1, ratio: 2 },
    ]);
  });

  it('shows the long-run alone when not compared', () => {
    const longRun = ratesOf([interval('2026-01-01', 10, 0, { goals: 5 })]);
    expect(radar(longRun, ratesOf([]), false)).toEqual([
      { axis: 'goals', longRun: 0.5, recent: null, ratio: null },
    ]);
  });
});

/** 20 one-day intervals: on the first 10 goals are 1 a match and the rating rises 9 a match. */
const split = Array.from({ length: 20 }, (_, i) =>
  i < 10
    ? interval(addDays('2026-01-01', i), 2, 18, { goals: 2 })
    : interval(addDays('2026-01-01', i), 4, -8, { goals: 0 }),
);

describe('medianSplit', () => {
  it('compares the rating change per match above the median with at or below it', () => {
    // Rates 1 (10 times) and 0 (10 times): the median is 0.5.
    expect(medianSplit(split, 'goals')).toEqual({
      stat: 'goals',
      median: 0.5,
      above: { intervals: 10, change: 9 },
      atOrBelow: { intervals: 10, change: -2 },
    });
  });

  it('is null when a side has fewer than 10', () => {
    expect(medianSplit(split.slice(0, 19), 'goals')).toBeNull();
    expect(medianSplit(split, 'saves')).toBeNull();
  });
});

describe('playstyle', () => {
  it('needs 20 clean intervals', () => {
    expect(playstyle(split.slice(1), '2026-01-20')).toMatchObject({
      intervals: 19,
      enough: false,
    });
  });

  it('builds the profile, comparing when 5 or more are recent', () => {
    const profile = playstyle(split, '2026-01-20');
    expect(profile).toMatchObject({ intervals: 20, enough: true, compared: true });
    expect(profile.longRun.rates.goals).toBeCloseTo(20 / 60);
    expect(profile.splits.map((s) => s.stat)).toEqual(['goals']);
    expect(profile.radar.map((a) => a.axis)).toEqual(['goals']);
  });

  it('shows the long-run alone with fewer than 5 recent', () => {
    const profile = playstyle(split, '2026-03-15');
    expect(profile.compared).toBe(false);
    expect(profile.radar[0]?.ratio).toBeNull();
  });
});

describe('trends', () => {
  it('gives the 30-day rate at each date with at least 5 intervals in the window', () => {
    const days = Array.from({ length: 7 }, (_, i) =>
      interval(addDays('2026-01-01', i * 10), 2, 0, { goals: i < 5 ? 2 : 0 }),
    );
    const lines = trends(days);
    // Every window of 30 days holds at most 3 intervals ten days apart.
    expect(lines.goals).toEqual([]);
    const dense = Array.from({ length: 7 }, (_, i) =>
      interval(addDays('2026-01-01', i), 2, 0, { goals: i < 5 ? 2 : 0 }),
    );
    expect(trends(dense).goals).toEqual([
      { date: '2026-01-05', value: 1 },
      { date: '2026-01-06', value: 10 / 12 },
      { date: '2026-01-07', value: 10 / 14 },
    ]);
    expect(trends(dense).saves).toEqual([]);
  });
});
