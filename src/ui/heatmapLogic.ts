// The calendar heatmap's arithmetic: which day sits in which cell, how strongly it is coloured,
// and where the arrow keys go. Weeks are columns (Monday first), weekdays are rows.

import { addDays, daysBetween, isoWeekStart } from '../core/analytics/dates.ts';
import { dailyChanges } from '../core/analytics/dailyChanges.ts';
import type { DailyPoint } from '../core/analytics/types.ts';

export type HeatCell = {
  date: string;
  /** Week column, 0 for the week of the first day. */
  col: number;
  /** Weekday row, 0 for Monday to 6 for Sunday. */
  row: number;
  /** Whether the day has a point in the series. */
  point: DailyPoint | null;
  /** Change from the previous point; null for a day with no point or the first point. */
  change: number | null;
  gapDays: number | null;
};

export type Heatmap = {
  cells: HeatCell[];
  /** Number of week columns. */
  weeks: number;
  /** The first and last day drawn. */
  first: string;
  last: string;
};

/** How many days back from the last point the heatmap reaches (12 months). */
export const HEATMAP_DAYS = 365;

/** One cell per day for the 12 months ending at the last point; null with no points. */
export function heatmap(points: readonly DailyPoint[]): Heatmap | null {
  const lastPoint = points.at(-1);
  if (!lastPoint) return null;
  const last = lastPoint.date;
  const first = addDays(last, -(HEATMAP_DAYS - 1));
  const gridStart = isoWeekStart(first);
  const byDate = new Map(points.map((p) => [p.date, p]));
  const changes = new Map(dailyChanges(points).map((c) => [c.date, c]));
  const cells: HeatCell[] = [];
  const total = daysBetween(first, last);
  for (let i = 0; i <= total; i += 1) {
    const date = addDays(first, i);
    const offset = daysBetween(gridStart, date);
    const change = changes.get(date);
    cells.push({
      date,
      col: Math.floor(offset / 7),
      row: offset % 7,
      point: byDate.get(date) ?? null,
      change: change?.change ?? null,
      gapDays: change?.gapDays ?? null,
    });
  }
  return { cells, weeks: (cells.at(-1)?.col ?? 0) + 1, first, last };
}

/**
 * The change at which a cell is at full strength: the 90th percentile of the changes' size, so
 * one outlier does not wash the rest out, and never below `floor`.
 */
export function intensityCap(changes: readonly (number | null)[], floor = 8): number {
  const sizes = changes
    .filter((c): c is number => c !== null)
    .map(Math.abs)
    .toSorted((a, b) => a - b);
  if (sizes.length === 0) return floor;
  const index = Math.min(sizes.length - 1, Math.floor(sizes.length * 0.9));
  return Math.max(floor, sizes[index] ?? floor);
}

/** Opacity from 0.22 to 1 for a change against the cap; zero change gives the lowest. */
export function intensity(change: number, cap: number): number {
  return 0.22 + 0.78 * Math.min(1, Math.abs(change) / cap);
}

export type CellKind = 'up' | 'down' | 'flat' | 'start' | 'none';

export function cellKind(cell: HeatCell): CellKind {
  if (!cell.point) return 'none';
  if (cell.change === null) return 'start';
  return cell.change > 0 ? 'up' : cell.change < 0 ? 'down' : 'flat';
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function weekdayName(row: number): string {
  return WEEKDAYS[row] ?? '';
}

/** Month labels for the top edge: the column that holds the first day of each month. */
export function monthLabels(cells: readonly HeatCell[]): { col: number; text: string }[] {
  const labels: { col: number; text: string }[] = [];
  for (const cell of cells) {
    const [, month, day] = cell.date.split('-').map(Number) as [number, number, number];
    const last = labels.at(-1);
    if (day === 1) {
      const text = MONTHS[month - 1] ?? '';
      if (!last || last.col < cell.col) labels.push({ col: cell.col, text });
    }
  }
  return labels;
}

export type MoveKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

/**
 * Where a key takes the focus: a week left or right, a day up or down (the days run down a
 * column and on into the next week), the first or last day. Stays inside the drawn days.
 */
export function moveDate(date: string, key: string, first: string, last: string): string | null {
  const step: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
  let next: string;
  if (key === 'Home') next = first;
  else if (key === 'End') next = last;
  else {
    const days = step[key];
    if (days === undefined) return null;
    next = addDays(date, days);
  }
  return next < first ? first : next > last ? last : next;
}

/** `Mon 14 Sep 2026: 1042, +9` or `Tue 15 Sep 2026: no rating that day`. */
export function cellLabel(cell: HeatCell, dayName: string): string {
  if (!cell.point) return `${dayName}: no rating that day`;
  const sign =
    cell.change === null
      ? 'first point'
      : cell.change > 0
        ? `+${cell.change}`
        : cell.change < 0
          ? `−${Math.abs(cell.change)}`
          : '0';
  return `${dayName}: ${cell.point.rating}, ${sign}`;
}
