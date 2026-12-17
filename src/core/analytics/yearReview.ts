// The year in review: the twelve months up to the latest point of one playlist's series.

import { addDays } from './dates.ts';
import { dailyChanges } from './dailyChanges.ts';
import type { DailyPoint } from './types.ts';

export type MonthChange = {
  /** `YYYY-MM`. */
  month: string;
  change: number;
  days: number;
};

export type YearReview = {
  from: string;
  to: string;
  /** Points in the year. */
  days: number;
  /** The latest rating minus the rating going into the year. */
  change: number;
  /** One per month with a point, oldest first. */
  months: MonthChange[];
  best: MonthChange | null;
  worst: MonthChange | null;
  /** The longest run of points that each rose, and its last day. */
  longestRise: { length: number; to: string } | null;
  /** Tiers entered in the year that were above every tier before it. */
  tiersReached: number[];
};

type Point = Pick<DailyPoint, 'date' | 'rating' | 'tierId'>;

/** Null without a point. A change is counted in the month of its later point. */
export function yearReview(points: readonly Point[]): YearReview | null {
  const last = points.at(-1);
  if (!last) return null;
  const from = addDays(last.date, -364);
  const within = dailyChanges(points).filter((c) => c.date >= from);
  const inYear = points.filter((p) => p.date >= from);
  const base = points.findLast((p) => p.date < from) ?? inYear[0] ?? last;

  const byMonth = new Map<string, MonthChange>();
  let run = 0;
  let longestRise: YearReview['longestRise'] = null;
  for (const c of within) {
    const month = c.date.slice(0, 7);
    const entry = byMonth.get(month) ?? { month, change: 0, days: 0 };
    byMonth.set(month, { month, change: entry.change + c.change, days: entry.days + 1 });
    run = c.change > 0 ? run + 1 : 0;
    if (run > 0 && (!longestRise || run > longestRise.length))
      longestRise = { length: run, to: c.date };
  }
  const months = [...byMonth.values()];
  const ranked = months.toSorted((a, b) => b.change - a.change);

  let highest = Math.max(0, ...points.filter((p) => p.date < from).map((p) => p.tierId ?? 0));
  if (highest === 0) highest = inYear[0]?.tierId ?? 0;
  const tiersReached: number[] = [];
  for (const p of inYear) {
    const tier = p.tierId ?? 0;
    for (let t = highest + 1; t <= tier; t += 1) tiersReached.push(t);
    highest = Math.max(highest, tier);
  }

  return {
    from,
    to: last.date,
    days: inYear.length,
    change: last.rating - base.rating,
    months,
    best: ranked[0] && ranked[0].change > 0 ? ranked[0] : null,
    worst: ranked.at(-1) && (ranked.at(-1)?.change ?? 0) < 0 ? (ranked.at(-1) ?? null) : null,
    longestRise,
    tiersReached,
  };
}
