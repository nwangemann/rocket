import { describe, expect, it } from 'vitest';
import type { LifetimeDay } from '../api/types.ts';
import {
  questRate,
  rankQuest,
  rateQuest,
  weeklyQuests,
  winsQuest,
  type QuestSeries,
} from './quests.ts';

// 2026-03-09 is a Monday; the week runs to Sunday the 15th.
const FROM = '2026-03-09';
const TO = '2026-03-15';

const point = (date: string, tierId: number | null, divisionId: number | null = 0) => ({
  date,
  tierId,
  divisionId,
});
const series = (
  playlistId: number,
  points: QuestSeries['points'],
  results: QuestSeries['results'] = [],
): QuestSeries => ({ playlistId, points, results });

describe('rankQuest', () => {
  it('asks for the tier above, in the playlist that began the week in the highest division', () => {
    const quest = rankQuest(
      [
        series(11, [point('2026-03-06', 14, 1)]),
        series(13, [point('2026-03-01', 12, 3), point('2026-03-10', 12, 2)]),
      ],
      FROM,
      TO,
    );
    expect(quest).toEqual({
      kind: 'rank',
      playlistId: 13,
      tierId: 13,
      current: { tierId: 12, divisionId: 2 },
      done: false,
    });
  });

  it('is done by a point in the week at the tier or above, and not by a later one', () => {
    const base = point('2026-03-08', 12, 3);
    expect(rankQuest([series(13, [base, point('2026-03-12', 13, 0)])], FROM, TO)?.done).toBe(true);
    expect(rankQuest([series(13, [base, point('2026-03-16', 13, 0)])], FROM, TO)).toMatchObject({
      done: false,
      current: { tierId: 12, divisionId: 3 },
    });
  });

  it('has nothing without a ranked point before the week, or at the top tier', () => {
    expect(rankQuest([series(13, [point('2026-03-10', 12)])], FROM, TO)).toBeNull();
    expect(rankQuest([series(13, [point('2026-03-01', 22)])], FROM, TO)).toBeNull();
    expect(rankQuest([series(13, [point('2026-03-01', null, null)])], FROM, TO)).toBeNull();
  });
});

describe('winsQuest', () => {
  // 28 days before the week: 9 Feb to 8 Mar.
  const doubles = series(
    11,
    [],
    [
      { date: '2026-02-08', wins: 50 }, // a day too early
      { date: '2026-02-09', wins: 20 },
      { date: '2026-03-08', wins: 24 },
      { date: '2026-03-09', wins: 4 },
      { date: '2026-03-15', wins: 3 },
      { date: '2026-03-16', wins: 9 }, // after the week
    ],
  );
  const standard = series(13, [], [{ date: '2026-03-01', wins: 8 }]);

  it('sets the weekly average of the 28 days before, rounded up to a multiple of 5', () => {
    // 44 wins in four weeks is 11 a week: 15.
    expect(winsQuest([standard, doubles], FROM, TO)).toEqual({
      kind: 'wins',
      playlistId: 11,
      target: 15,
      value: 7,
      done: false,
    });
  });

  it('takes another playlist than the one to avoid when it has wins, and never asks for under 5', () => {
    expect(winsQuest([standard, doubles], FROM, TO, 11)).toMatchObject({
      playlistId: 13,
      target: 5,
    });
    expect(winsQuest([doubles], FROM, TO, 11)).toMatchObject({ playlistId: 11 });
  });

  it('is done at the target, and has nothing when no playlist won before', () => {
    const won = series(
      13,
      [],
      [
        { date: '2026-03-01', wins: 8 },
        { date: '2026-03-11', wins: 5 },
      ],
    );
    expect(winsQuest([won], FROM, TO)).toMatchObject({ target: 5, value: 5, done: true });
    expect(winsQuest([series(13, [], [{ date: '2026-03-10', wins: 3 }])], FROM, TO)).toBeNull();
  });
});

const row = (localDate: string, counts: Partial<LifetimeDay> = {}): LifetimeDay => ({
  localDate,
  wins: null,
  goals: 0,
  mvps: null,
  saves: 0,
  assists: 0,
  shots: 0,
  matchesSince: 10,
  ...counts,
});

describe('questRate', () => {
  const rows = [
    row('2026-03-01', { goals: 100, shots: 200, saves: 50 }),
    row('2026-03-02', { goals: 106, shots: 220, saves: 58, matchesSince: 4 }),
    row('2026-03-03', { goals: 110, shots: 225, saves: 62, matchesSince: null }),
  ];

  it('is goals over shots for shooting, and a count over the matches otherwise', () => {
    expect(questRate(rows, 0, 1, 'shooting')).toBeCloseTo(6 / 20);
    expect(questRate(rows, 0, 1, 'saves')).toBe(2);
  });

  it('is null without matches, without shots, or between a row and itself', () => {
    expect(questRate(rows, 0, 2, 'saves')).toBeNull();
    expect(questRate(rows, 0, 2, 'shooting')).toBeCloseTo(10 / 25);
    expect(questRate(rows, 1, 1, 'shooting')).toBeNull();
  });
});

describe('rateQuest', () => {
  // The week of 9 Mar 2026 is turn 2931 since 5 Jan 1970: 2931 mod 4 is 3, assists.
  const before = [
    row('2026-01-01', { assists: 0, goals: 0, shots: 0 }),
    row('2026-02-07', { assists: 10, goals: 10, shots: 40 }), // 30 days before the week: the start
    row('2026-03-08', { assists: 30, goals: 30, shots: 80, matchesSince: 20 }),
  ];

  it('asks to beat the rate of the 30 days before, with the stat of the week', () => {
    // 20 assists in 20 matches before; 6 in 4 in the week.
    const quest = rateQuest(
      [...before, row('2026-03-10', { assists: 36, goals: 31, shots: 90, matchesSince: 4 })],
      FROM,
      TO,
    );
    expect(quest).toEqual({ kind: 'rate', stat: 'assists', baseline: 1, value: 1.5, done: true });
  });

  it('has no value before a sync in the week', () => {
    expect(rateQuest(before, FROM, TO)).toMatchObject({
      stat: 'assists',
      value: null,
      done: false,
    });
  });

  it('passes over a stat with no earlier rate, and needs two syncs before the week', () => {
    const noMatches = before.map((r) => ({ ...r, matchesSince: null }));
    expect(rateQuest(noMatches, FROM, TO)).toMatchObject({ stat: 'shooting', baseline: 0.5 });
    expect(rateQuest(before.slice(2), FROM, TO)).toBeNull();
  });
});

describe('weeklyQuests', () => {
  it('covers the ISO week of the date and keeps the wins quest off the rank playlist', () => {
    const week = weeklyQuests(
      [
        series(13, [point('2026-03-01', 12, 3)], [{ date: '2026-03-01', wins: 30 }]),
        series(11, [point('2026-03-01', 12, 1)], [{ date: '2026-03-01', wins: 4 }]),
      ],
      [],
      '2026-03-12',
    );
    expect(week.from).toBe(FROM);
    expect(week.to).toBe(TO);
    expect(week.quests.map((q) => [q.kind, 'playlistId' in q ? q.playlistId : null])).toEqual([
      ['rank', 13],
      ['wins', 11],
    ]);
  });
});
