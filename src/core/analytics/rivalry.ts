// The rivalry between two playlists: the gap between their ratings over time.

import { addDays } from './dates.ts';
import type { RatingPoint } from './types.ts';

export const RIVALRY_DAYS = 30;

export type Rivalry = {
  /** The first series' rating minus the second's at the latest day of either. */
  now: number;
  /** The gap `RIVALRY_DAYS` days before that; null when either series began later. */
  before: number | null;
  /** The widest gap either way, and the day it was reached. */
  widest: { gap: number; date: string };
};

/** The rating of the latest point at or before the date. */
const at = (points: readonly RatingPoint[], date: string) =>
  points.findLast((point) => point.date <= date)?.rating ?? null;

/** Each series carries its latest rating forward to the other's days. Null when either is empty. */
export function rivalry(a: readonly RatingPoint[], b: readonly RatingPoint[]): Rivalry | null {
  const dates = [...new Set([...a, ...b].map((point) => point.date))].toSorted();
  const last = dates.at(-1);
  let widest: Rivalry['widest'] | null = null;
  for (const date of dates) {
    const ra = at(a, date);
    const rb = at(b, date);
    if (ra === null || rb === null) continue;
    if (!widest || Math.abs(ra - rb) > Math.abs(widest.gap)) widest = { gap: ra - rb, date };
  }
  if (!last || !widest) return null;
  const then = addDays(last, -RIVALRY_DAYS);
  const beforeA = at(a, then);
  const beforeB = at(b, then);
  return {
    now: (at(a, last) ?? 0) - (at(b, last) ?? 0),
    before: beforeA === null || beforeB === null ? null : beforeA - beforeB,
    widest,
  };
}

/** A series' change since a day: its latest rating minus the rating going into that day. */
export function changeSince(points: readonly RatingPoint[], start: string): number | null {
  const last = points.at(-1);
  const base = points.findLast((p) => p.date < start) ?? points.find((p) => p.date >= start);
  return last && base ? last.rating - base.rating : null;
}
