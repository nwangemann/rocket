import { describe, expect, it } from 'vitest';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { WORKED } from '../core/analytics/fixture.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { dayDetails, lifetimeChanges } from './dayLogic.ts';

const row = (localDate: string, goals: number, wins = 10): LifetimeDay => ({
  localDate,
  wins,
  goals,
  mvps: 1,
  saves: goals * 2,
  assists: 3,
  shots: goals * 3,
  matchesSince: 2,
});

const sync = (date: string, rating: number, matches: number | null): DailyPoint => ({
  date,
  rating,
  tierId: 3,
  divisionId: 0,
  matches,
  percentile: null,
  source: matches === null ? 'tracker' : 'sync',
});

describe('dayDetails (worked example)', () => {
  const events = rankEvents(WORKED);

  it('gives the change, the gap and the neighbours', () => {
    const details = dayDetails(WORKED, [], events, [], '2026-01-12');
    expect(details).toMatchObject({ index: 3, change: 9, gapDays: 4 });
    expect(details?.previous?.date).toBe('2026-01-08');
    expect(details?.next?.date).toBe('2026-01-14');
    expect(details?.events).toEqual(['Rank up']);
  });

  it('has no change or previous day for the first point, and no next for the last', () => {
    expect(dayDetails(WORKED, [], events, [], '2026-01-05')).toMatchObject({
      change: null,
      gapDays: null,
      previous: null,
    });
    expect(dayDetails(WORKED, [], events, [], '2026-01-20')?.next).toBeNull();
  });

  it('is null for a day with no point', () => {
    expect(dayDetails(WORKED, [], events, [], '2026-01-07')).toBeNull();
    expect(dayDetails([], [], [], [], '2026-01-07')).toBeNull();
  });
});

describe('matches since the previous sync point', () => {
  it('is the difference of the two match counts, skipping points without one', () => {
    const points = [
      sync('2026-02-01', 500, null),
      sync('2026-02-02', 510, 40),
      sync('2026-02-03', 505, null),
      sync('2026-02-04', 520, 47),
    ];
    expect(dayDetails(points, [], [], [], '2026-02-04')?.matchesSince).toBe(7);
    expect(dayDetails(points, [], [], [], '2026-02-02')?.matchesSince).toBeNull();
  });

  it('is null across a season change (the count went down)', () => {
    const points = [sync('2026-02-01', 500, 90), sync('2026-02-02', 510, 3)];
    expect(dayDetails(points, [], [], [], '2026-02-02')?.matchesSince).toBeNull();
  });
});

describe('lifetimeChanges', () => {
  it('gives the rate over every sync since the previous day, two decimals apart', () => {
    const rows = [
      row('2026-01-01', 100),
      row('2026-01-02', 104),
      { ...row('2026-01-02', 109), matchesSince: 4 },
    ];
    expect(lifetimeChanges(rows, '2026-01-02')?.[0]).toMatchObject({ change: 9, rate: 1.5 });
  });

  const rows = [row('2026-01-01', 100), row('2026-01-02', 104), row('2026-01-02', 106)];

  it('compares the day with the previous sync date, using the last sync of a day', () => {
    const changes = lifetimeChanges(rows, '2026-01-02');
    expect(changes?.find((c) => c.id === 'goals')?.change).toBe(6);
    expect(changes?.find((c) => c.id === 'saves')?.change).toBe(12);
    expect(changes?.map((c) => c.label)).toEqual([
      'Goals',
      'Saves',
      'Assists',
      'Shots',
      'Wins',
      'MVPs',
    ]);
  });

  it('is null when either neighbouring sync is missing', () => {
    expect(lifetimeChanges(rows, '2026-01-01')).toBeNull();
    expect(lifetimeChanges(rows, '2026-01-09')).toBeNull();
    expect(lifetimeChanges([], '2026-01-02')).toBeNull();
  });
});
