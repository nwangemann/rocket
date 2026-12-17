import { describe, expect, it } from 'vitest';
import { achievements, featMarks, lifetimeMarks, tierFamily, tierMarks } from './achievements.ts';
import { addDays } from './dates.ts';

const START = '2026-01-01';
/** One point a day from `START`. */
const series = (ratings: readonly number[], tiers: readonly (number | null)[] = []) =>
  ratings.map((rating, i) => ({ date: addDays(START, i), rating, tierId: tiers[i] ?? null }));
const byId = (marks: ReturnType<typeof featMarks>, id: string) => marks.find((m) => m.id === id)!;

describe('tierFamily', () => {
  it('groups the tiers in threes, with Supersonic Legend alone', () => {
    expect([0, 1, 3, 4, 13, 15, 16, 21, 22].map(tierFamily)).toEqual([0, 1, 1, 2, 5, 5, 6, 7, 8]);
  });
});

describe('tierMarks', () => {
  it('dates each family from the first day at or above it, and adds the next one unearned', () => {
    // Gold III, Platinum I, back to Gold, straight to Diamond I.
    const marks = tierMarks(series([1, 2, 3, 4], [9, 10, 9, 13]));
    expect(marks.map((m) => [m.id, m.earned, m.date])).toEqual([
      ['tier-3', true, '2026-01-01'],
      ['tier-4', true, '2026-01-02'],
      ['tier-5', true, '2026-01-04'],
      ['tier-6', false, null],
    ]);
  });

  it('dates a family that was skipped from the day a higher one was reached', () => {
    const marks = tierMarks(series([1, 2], [9, 13]));
    expect(marks.find((m) => m.id === 'tier-4')?.date).toBe('2026-01-02');
  });

  it('has nothing without a ranked point, and no next mark at the top', () => {
    expect(tierMarks(series([1, 2], [null, 0]))).toEqual([]);
    expect(tierMarks(series([1], [22])).map((m) => m.id)).toEqual(['tier-8']);
  });
});

describe('featMarks', () => {
  it('finds a big day and a run of five rises', () => {
    const marks = featMarks(series([100, 105, 110, 115, 120, 125, 160]));
    expect(byId(marks, 'rise')).toMatchObject({ earned: true, date: '2026-01-06' });
    expect(byId(marks, 'big-day')).toMatchObject({ earned: true, date: '2026-01-07' });
  });

  it('gives progress for what is not earned yet', () => {
    const marks = featMarks(series([100, 115, 110, 120]));
    expect(byId(marks, 'big-day')).toMatchObject({ earned: false, date: null, progress: 0.5 });
    expect(byId(marks, 'rise')).toMatchObject({ earned: false, progress: 0.2 });
    expect(byId(marks, 'century')).toMatchObject({ earned: false, progress: 0.2 });
    expect(byId(marks, 'regular')).toMatchObject({ earned: false, progress: 0.04 });
    expect(byId(marks, 'comeback')).toMatchObject({ earned: false, progress: null });
  });

  it('counts a century only inside 30 days', () => {
    const slow = [
      { date: '2026-01-01', rating: 500, tierId: null },
      { date: '2026-02-15', rating: 600, tierId: null },
    ];
    expect(byId(featMarks(slow), 'century').earned).toBe(false);
    const fast = [slow[0]!, { date: '2026-01-31', rating: 600, tierId: null }];
    expect(byId(featMarks(fast), 'century')).toMatchObject({ earned: true, date: '2026-01-31' });
  });

  it('earns a comeback on the day the peak is won back after a fall of 50', () => {
    const shallow = featMarks(series([500, 460, 500]));
    expect(byId(shallow, 'comeback').earned).toBe(false);
    const deep = featMarks(series([500, 450, 480, 505]));
    expect(byId(deep, 'comeback')).toMatchObject({ earned: true, date: '2026-01-04' });
  });

  it('earns regular on the hundredth day with a point', () => {
    const marks = featMarks(series(Array.from({ length: 120 }, () => 500)));
    expect(byId(marks, 'regular')).toMatchObject({ earned: true, date: addDays(START, 99) });
  });
});

const row = (localDate: string, wins: number | null, goals = 0) => ({
  localDate,
  wins,
  goals,
  assists: 0,
  saves: 0,
  mvps: null,
});

describe('lifetimeMarks', () => {
  it('dates a mark from the first sync at or past it', () => {
    const marks = lifetimeMarks([
      row('2026-01-01', 990),
      row('2026-01-02', null),
      row('2026-01-03', 1004),
    ]);
    expect(marks.find((m) => m.id === 'wins-1000')).toMatchObject({
      earned: true,
      date: '2026-01-03',
    });
    expect(marks.find((m) => m.id === 'wins-2500')).toMatchObject({
      earned: false,
      progress: 1004 / 2500,
    });
  });

  it('has no date for a mark passed before the first sync, and none earned without counts', () => {
    const marks = lifetimeMarks([row('2026-01-01', 1200, 6000)]);
    expect(marks.find((m) => m.id === 'wins-1000')).toMatchObject({ earned: true, date: null });
    expect(marks.find((m) => m.id === 'goals-5000')).toMatchObject({ earned: true, date: null });
    expect(marks.find((m) => m.id === 'mvps-500')).toMatchObject({ earned: false, progress: 0 });
  });
});

describe('achievements', () => {
  it('lists tiers, then feats, then lifetime marks', () => {
    const kinds = achievements(series([1, 2], [9, 9]), []).map((m) => m.kind);
    expect(kinds).toEqual([
      ...Array(2).fill('tier'),
      ...Array(5).fill('feat'),
      ...Array(6).fill('lifetime'),
    ]);
  });
});
