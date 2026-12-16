// The calendar time axis of the charts: one slot for every day (or week, or month), also where
// there is no data, and the arithmetic that lets charts with different slots show the same days.
//
// Two units are used. A *day edge* counts days from the axis's first day, so day 0 covers the
// span 0 to 1. A *logical* position is the chart library's: slot i is centred on i, and a visible
// range `{from, to}` covers the slots from the left side of `from` to the right side of `to`.

import { addDays, daysBetween, isoWeekStart, monthStart } from '../core/analytics/dates.ts';

export type AxisUnit = 'line' | 'week' | 'month';

export type CalendarAxis = {
  unit: AxisUnit;
  /** The first day with data; day edges count from it. */
  first: string;
  /** Days from the first to the last day with data. */
  total: number;
  /** The start date of every slot, with none left out. */
  slots: readonly string[];
  /** Where each slot starts, as a day edge, and where the last one ends. */
  edges: readonly number[];
};

export type Span = { start: number; end: number };
export type LogicalRange = { from: number; to: number };

/** The start date of the slot that holds a day. */
export function slotOf(date: string, unit: AxisUnit): string {
  if (unit === 'week') return isoWeekStart(date);
  return unit === 'month' ? monthStart(date) : date;
}

function nextSlot(slot: string, unit: AxisUnit): string {
  if (unit === 'line') return addDays(slot, 1);
  // 31 days after the first of a month is always in the next one.
  return unit === 'week' ? addDays(slot, 7) : monthStart(addDays(slot, 31));
}

export function calendarAxis(first: string, last: string, unit: AxisUnit): CalendarAxis {
  const slots: string[] = [];
  const edges: number[] = [];
  let slot = slotOf(first, unit);
  for (; slot <= last; slot = nextSlot(slot, unit)) {
    slots.push(slot);
    edges.push(daysBetween(first, slot));
  }
  edges.push(daysBetween(first, slot));
  return { unit, first, total: daysBetween(first, last), slots, edges };
}

/** One entry per slot: the data where there is some, and the bare time (an empty slot) elsewhere. */
export function fillSlots<T extends { time: string }>(
  axis: CalendarAxis,
  data: readonly T[],
): (T | { time: string })[] {
  const byTime = new Map(data.map((d) => [d.time, d]));
  return axis.slots.map((time) => byTime.get(time) ?? { time });
}

/** Maps a position along `from` to the same place along `to`; past the ends the last step goes on. */
function interpolate(x: number, from: (i: number) => number, to: (i: number) => number, n: number) {
  let low = 0;
  let high = n - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    if (from(mid) <= x) low = mid;
    else high = mid - 1;
  }
  const part = (x - from(low)) / (from(low + 1) - from(low));
  return to(low) + part * (to(low + 1) - to(low));
}

const same = (i: number) => i;

/** The library's visible range that shows exactly these day edges. */
export function spanToLogical(axis: CalendarAxis, span: Span): LogicalRange {
  const edge = (i: number) => axis.edges[i] ?? 0;
  const n = axis.slots.length;
  return {
    from: interpolate(span.start, edge, same, n),
    to: interpolate(span.end, edge, same, n) - 1,
  };
}

/** The day edges a visible range covers. */
export function logicalToSpan(axis: CalendarAxis, range: LogicalRange): Span {
  const edge = (i: number) => axis.edges[i] ?? 0;
  const n = axis.slots.length;
  return {
    start: interpolate(range.from, same, edge, n),
    end: interpolate(range.to + 1, same, edge, n),
  };
}

/** The visible range holding the whole slots from one day to another. */
export function datesToLogical(axis: CalendarAxis, from: string, to: string): LogicalRange {
  const index = (date: string) =>
    Math.max(
      0,
      axis.slots.findLastIndex((slot) => slot <= date),
    );
  return { from: index(from), to: index(to) };
}

/**
 * The visible range for a window from one day offset to another, both days included. At either end
 * of the data the whole first or last slot is shown.
 */
export function windowToLogical(axis: CalendarAxis, window: Span): LogicalRange {
  return spanToLogical(axis, {
    start: window.start <= 0 ? (axis.edges[0] ?? 0) : window.start,
    end: window.end >= axis.total ? (axis.edges.at(-1) ?? 0) : window.end + 1,
  });
}

/** The window of day offsets a visible range shows, cut to the days that have data. */
export function logicalToWindow(axis: CalendarAxis, range: LogicalRange): Span {
  const span = logicalToSpan(axis, range);
  // A view can lie wholly past the last day, inside the rest of its week or month.
  const start = Math.min(axis.total, Math.max(0, span.start));
  return { start, end: Math.max(start, Math.min(axis.total, span.end - 1)) };
}

/** The same view on another axis, for when the chart type or the data changes. */
export function moveToAxis(from: CalendarAxis, to: CalendarAxis, range: LogicalRange) {
  const window = logicalToWindow(from, range);
  const shift = daysBetween(to.first, from.first);
  return windowToLogical(to, { start: window.start + shift, end: window.end + shift });
}

/** Equal but for rounding. */
export function sameRange(a: LogicalRange, b: LogicalRange): boolean {
  return Math.abs(a.from - b.from) < 1e-3 && Math.abs(a.to - b.to) < 1e-3;
}
