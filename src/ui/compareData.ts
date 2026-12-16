// What compare mode draws: the main playlists as change from the start of the visible range.

import { daysBetween } from '../core/analytics/dates.ts';
import { relative } from '../core/analytics/relative.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import { signed as signedWhole } from './tilesLogic.ts';
import { CHART_COLORS } from './chartTheme.ts';
import { snapPoint } from './crosshair.ts';

/** The playlists compare mode overlays, in legend order. */
export const COMPARE_IDS = [10, 11, 13] as const;

export type CompareSeries = {
  id: number;
  name: string;
  points: readonly DailyPoint[];
};

/** Each playlist has its own line colour. Orange stays free: it means "down" everywhere else. */
export const COMPARE_COLORS: Readonly<Record<number, string>> = {
  10: CHART_COLORS.line,
  11: CHART_COLORS.ma7,
  13: CHART_COLORS.ma30,
};

export function compareColor(id: number): string {
  return COMPARE_COLORS[id] ?? CHART_COLORS.text;
}

/** Playlists worth drawing: those with at least two points. */
export function comparable(series: readonly CompareSeries[]): CompareSeries[] {
  return series.filter((s) => s.points.length >= 2);
}

export type CompareLine = { id: number; data: { time: string; value: number }[] };

/**
 * A playlist as change from the first point at or after `from` (the value `relative` gives).
 * Points before `from` are kept, below or above zero, so the view can be moved back in time.
 */
function rebased(points: readonly DailyPoint[], from: string): { date: string; value: number }[] {
  const base = points.find((p) => p.date >= from);
  if (!base) return [];
  const before = points.filter((p) => p.date < base.date);
  return [
    ...before.map((p) => ({ date: p.date, value: p.rating - base.rating })),
    ...relative(points, from),
  ];
}

/** One line per playlist. */
export function compareLines(series: readonly CompareSeries[], from: string): CompareLine[] {
  return series.map((s) => ({
    id: s.id,
    data: rebased(s.points, from).map(({ date, value }) => ({ time: date, value })),
  }));
}

export type CompareRow = { id: number; name: string; change: number; rating: number };

/** For the tooltip: each playlist's change and rating at the last point on or before `date`. */
export function compareRows(
  series: readonly CompareSeries[],
  from: string,
  date: string,
): CompareRow[] {
  return series.flatMap((s) => {
    const shown = rebased(s.points, from);
    const at = shown.findLast((p) => p.date <= date);
    const point = at && s.points.find((p) => p.date === at.date);
    return at && point ? [{ id: s.id, name: s.name, change: at.value, rating: point.rating }] : [];
  });
}

/** The day with a point in any line that is nearest to `date`; the earlier one on a tie. */
export function nearestDay(series: readonly CompareSeries[], date: string): string | null {
  let best: string | null = null;
  for (const { points } of series) {
    const day = snapPoint(points, date)?.date;
    if (!day) continue;
    const closer = best === null ? -1 : distance(day, date) - distance(best, date);
    if (best === null || closer < 0 || (closer === 0 && day < best)) best = day;
  }
  return best;
}

function distance(a: string, b: string): number {
  return Math.abs(daysBetween(a, b));
}

/** A change with its sign: +12, \u22128 (a true minus), 0. */
export function signed(value: number): string {
  return signedWhole(Math.round(value));
}
