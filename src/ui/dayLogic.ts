// What the day drawer shows for one point of the series, as plain data.

import { dailyChanges } from '../core/analytics/dailyChanges.ts';
import { dailyMatches } from '../core/analytics/dailyMatches.ts';
import { rateBetween, type LifetimeStat } from '../core/analytics/perMatch.ts';
import type { DailyPoint, RankEvent } from '../core/analytics/types.ts';
import type { Step } from '../core/analytics/results.ts';
import type { DayResult, LifetimeDay, SeasonMarker } from '../core/api/types.ts';
import { eventNames } from './eventData.ts';
import { addDays } from '../core/analytics/dates.ts';

/** Anything that can take focus back when the drawer closes: a chart area or a heatmap cell. */
export type Opener = { focus: () => void };

export type StatChange = {
  id: string;
  label: string;
  change: number;
  /** The change per counted match; null when the matches in between are not known. */
  rate: number | null;
};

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
  /** Lifetime changes and their per-match rates since the previous sync; null unless both neighbouring syncs exist. */
  lifetime: StatChange[] | null;
  events: string[];
  /** Wins and losses since the previous sync point; null when the matches are not known. */
  result: DayResult | null;
  /** The rating step per match, rounded, when this day's result is estimated; else null. */
  step: number | null;
};

/** The results of one playlist's series, as `GET /api/dashboard` gives them. */
export type SeriesResults = { results: readonly DayResult[]; step: Step | null };

const NO_RESULTS: SeriesResults = { results: [], step: null };

/** The words for where a result comes from, shown in small text beside it. */
export function resultSourceText(result: DayResult): string | null {
  if (result.source === 'matches') return 'from match results';
  if (result.source === 'lifetime') return 'from lifetime wins';
  if (result.source === 'estimated') return 'estimated';
  return null;
}

const STATS: readonly { id: LifetimeStat; label: string }[] = [
  { id: 'goals', label: 'Goals' },
  { id: 'saves', label: 'Saves' },
  { id: 'assists', label: 'Assists' },
  { id: 'shots', label: 'Shots' },
  { id: 'wins', label: 'Wins' },
  { id: 'mvps', label: 'MVPs' },
];

/** Where the last row of each date is, oldest date first. `rows` are in the order of the syncs. */
function lastPerDate(rows: readonly LifetimeDay[]): { date: string; row: number }[] {
  const byDate = new Map<string, number>();
  rows.forEach((row, i) => byDate.set(row.localDate, i));
  return [...byDate]
    .map(([date, row]) => ({ date, row }))
    .toSorted((a, b) => (a.date < b.date ? -1 : 1));
}

export function lifetimeChanges(rows: readonly LifetimeDay[], date: string): StatChange[] | null {
  const days = lastPerDate(rows);
  const index = days.findIndex((day) => day.date === date);
  const to = days[index]?.row;
  const from = days[index - 1]?.row;
  if (to === undefined || from === undefined) return null;
  const changes: StatChange[] = [];
  for (const { id, label } of STATS) {
    const now = rows[to]?.[id] ?? null;
    const then = rows[from]?.[id] ?? null;
    if (now === null || then === null) return null;
    changes.push({ id, label, change: now - then, rate: rateBetween(rows, from, to, id) });
  }
  return changes;
}

export function dayDetails(
  points: readonly DailyPoint[],
  lifetime: readonly LifetimeDay[],
  events: readonly RankEvent[],
  seasonMarkers: readonly SeasonMarker[],
  date: string,
  results: SeriesResults = NO_RESULTS,
): DayDetails | null {
  const index = points.findIndex((p) => p.date === date);
  const point = points[index];
  if (!point) return null;
  const change = dailyChanges(points).find((c) => c.date === date);
  const result =
    point.source === 'sync' ? (results.results.find((r) => r.date === date) ?? null) : null;
  return {
    point,
    index,
    previous: points[index - 1] ?? null,
    next: points[index + 1] ?? null,
    change: change?.change ?? null,
    gapDays: change?.gapDays ?? null,
    matchesSince: dailyMatches(points, seasonMarkers).find((d) => d.date === date)?.matches ?? null,
    lifetime: lifetimeChanges(lifetime, date),
    events: eventNames(events, date, addDays(date, 1)),
    result,
    step: result?.source === 'estimated' && results.step ? Math.round(results.step.step) : null,
  };
}
