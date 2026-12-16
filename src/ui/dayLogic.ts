// What the day drawer shows for one point of the series, as plain data.

import { dailyChanges } from '../core/analytics/dailyChanges.ts';
import type { DailyPoint, RankEvent } from '../core/analytics/types.ts';
import type { LifetimeDay } from '../core/api/types.ts';
import { eventNames } from './eventData.ts';
import { addDays } from '../core/analytics/dates.ts';

/** Anything that can take focus back when the drawer closes: a chart area or a heatmap cell. */
export type Opener = { focus: () => void };

export type StatChange = { id: string; label: string; change: number };

export type DayDetails = {
  point: DailyPoint;
  index: number;
  /** The previous and next points of the series, for the previous and next buttons. */
  previous: DailyPoint | null;
  next: DailyPoint | null;
  /** Change from the previous point, and the calendar days between them. */
  change: number | null;
  gapDays: number | null;
  /** Matches played between the previous sync point and this one; null when not known. */
  matchesSince: number | null;
  /** Lifetime changes since the previous sync; null unless both neighbouring syncs exist. */
  lifetime: StatChange[] | null;
  events: string[];
};

const STATS: readonly { id: keyof Omit<LifetimeDay, 'localDate'>; label: string }[] = [
  { id: 'goals', label: 'Goals' },
  { id: 'saves', label: 'Saves' },
  { id: 'assists', label: 'Assists' },
  { id: 'shots', label: 'Shots' },
  { id: 'wins', label: 'Wins' },
  { id: 'mvps', label: 'MVPs' },
];

/** The last sync row of each date, ascending. */
function lastPerDate(rows: readonly LifetimeDay[]): LifetimeDay[] {
  const byDate = new Map<string, LifetimeDay>();
  for (const row of rows) byDate.set(row.localDate, row);
  return [...byDate.values()].toSorted((a, b) => (a.localDate < b.localDate ? -1 : 1));
}

export function lifetimeChanges(rows: readonly LifetimeDay[], date: string): StatChange[] | null {
  const days = lastPerDate(rows);
  const index = days.findIndex((row) => row.localDate === date);
  const today = days[index];
  const before = days[index - 1];
  if (index < 1 || !today || !before) return null;
  const changes: StatChange[] = [];
  for (const { id, label } of STATS) {
    const now = today[id];
    const then = before[id];
    if (now === null || then === null) return null;
    changes.push({ id, label, change: now - then });
  }
  return changes;
}

/** The sync point before this one: the nearest earlier point that has a match count. */
function matchesBetween(points: readonly DailyPoint[], index: number): number | null {
  const point = points[index];
  if (!point || point.matches === null) return null;
  const before = points.slice(0, index).findLast((p) => p.matches !== null);
  if (!before || before.matches === null) return null;
  const played = point.matches - before.matches;
  // A new season starts the count again: the difference is then meaningless.
  return played >= 0 ? played : null;
}

export function dayDetails(
  points: readonly DailyPoint[],
  lifetime: readonly LifetimeDay[],
  events: readonly RankEvent[],
  date: string,
): DayDetails | null {
  const index = points.findIndex((p) => p.date === date);
  const point = points[index];
  if (!point) return null;
  const change = dailyChanges(points).find((c) => c.date === date);
  return {
    point,
    index,
    previous: points[index - 1] ?? null,
    next: points[index + 1] ?? null,
    change: change?.change ?? null,
    gapDays: change?.gapDays ?? null,
    matchesSince: matchesBetween(points, index),
    lifetime: lifetimeChanges(lifetime, date),
    events: eventNames(events, date, addDays(date, 1)),
  };
}
