// What the shared crosshair needs, as plain data: where it sits on each chart for a given day,
// and what the one tooltip says.

import type { DailyPoint, RankEvent } from '../core/analytics/types.ts';
import { addDays, daysBetween } from '../core/analytics/dates.ts';
import { candleData, type CandleBar, type ChartMode, type LinePoint } from './chartData.ts';
import { eventNames } from './eventData.ts';
import { rankText, signed, toneOf, type Tone } from './tilesLogic.ts';

/** The point nearest to the day; the earlier one when two are equally near. */
export function snapPoint(points: readonly DailyPoint[], date: string): DailyPoint | undefined {
  return nearest(points, (p) => p.date, date, daysBetween);
}

/** The item nearest to a time in an ascending list; the earlier one on a tie. */
function nearest<T>(
  items: readonly T[],
  timeOf: (item: T) => string,
  time: string,
  apart: (from: string, to: string) => number,
): T | undefined {
  const index = items.findIndex((item) => timeOf(item) >= time);
  if (index < 0) return items.at(-1);
  const after = items[index];
  const before = items[index - 1];
  if (!after || !before) return after;
  return apart(timeOf(before), time) <= apart(time, timeOf(after)) ? before : after;
}

function monthNumber(date: string): number {
  return Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
}

/** Whole months between two month starts. */
function monthsBetween(from: string, to: string): number {
  return monthNumber(to) - monthNumber(from);
}

export type CrosshairTarget = { time: string; price: number };

/**
 * What the pointer over a slot of the main chart reads: the nearest point, or the nearest candle.
 * `date` is a day with a point (the candle's first), `time` and `price` where the crosshair goes.
 */
export function readSlot(
  points: readonly DailyPoint[],
  bars: readonly CandleBar[],
  mode: ChartMode,
  slot: string,
): (CrosshairTarget & { date: string }) | null {
  if (mode === 'line') {
    const point = snapPoint(points, slot);
    return point ? { date: point.date, time: point.date, price: point.rating } : null;
  }
  const bar = nearest(bars, (b) => b.time, slot, mode === 'week' ? daysBetween : monthsBetween);
  const point = bar && points.find((p) => p.date >= bar.time);
  return point ? { date: point.date, time: bar.time, price: bar.close } : null;
}

/**
 * Where the crosshair goes on the indicator chart: its value nearest to the day. An indicator may
 * have values for only some days, and none is read outside them.
 */
export function indicatorTarget(line: readonly LinePoint[], date: string): CrosshairTarget | null {
  const first = line[0];
  const last = line.at(-1);
  if (!first || !last || date < first.time || date > last.time) return null;
  const at = nearest(line, (p) => p.time, date, daysBetween);
  return at ? { time: at.time, price: at.value } : null;
}

/** Where the crosshair goes on the main chart: a point on a line, the candle holding the day. */
export function mainTarget(
  points: readonly DailyPoint[],
  bars: readonly CandleBar[],
  mode: ChartMode,
  date: string,
): CrosshairTarget | null {
  if (mode === 'line') {
    const point = snapPoint(points, date);
    return point ? { time: point.date, price: point.rating } : null;
  }
  const bar = bars.findLast((b) => b.time <= date) ?? bars[0];
  return bar ? { time: bar.time, price: bar.close } : null;
}

export type TooltipInfo = {
  /** The day, or the week or month a candle stands for. */
  title: string;
  rating: number;
  /** Change from the previous point (a line) or from the open (a candle). */
  change: number | null;
  tone: Tone;
  changeText: string;
  /** What the change is measured against, in words. */
  changeNote: string;
  rank: string;
  tierId: number | null;
  divisionId: number | null;
  /** High and low, for a candle. */
  range: { high: number; low: number } | null;
  /** Rank up, rank down or new high on this day (or within this candle). */
  events: string[];
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** `Mon 14 Sep 2026` (UTC arithmetic only, so the weekday never depends on the time zone). */
export function dayText(date: string, weekday = true): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const name = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? '';
  const base = `${d} ${MONTHS[m - 1] ?? ''} ${y}`;
  return weekday ? `${name} ${base}` : base;
}

function build(
  title: string,
  rating: number,
  change: number | null,
  changeNote: string,
  at: DailyPoint | undefined,
  range: TooltipInfo['range'],
  events: string[],
): TooltipInfo {
  const tierId = at?.tierId ?? null;
  const divisionId = at?.divisionId ?? null;
  return {
    title,
    rating,
    change,
    tone: change === null ? 'neutral' : toneOf(change),
    changeText: change === null ? 'first point' : signed(change),
    changeNote,
    rank: tierId === null ? 'Rank unknown' : rankText(tierId, divisionId),
    tierId,
    divisionId,
    range,
    events,
  };
}

/** The tooltip for a day in line mode, or for the candle holding it in the candle modes. */
export function tooltipFor(
  points: readonly DailyPoint[],
  mode: ChartMode,
  date: string,
  events: readonly RankEvent[] = [],
): TooltipInfo | null {
  if (mode === 'line') {
    const point = snapPoint(points, date);
    if (!point) return null;
    const index = points.indexOf(point);
    const previous = points[index - 1];
    return build(
      dayText(point.date),
      point.rating,
      previous ? point.rating - previous.rating : null,
      'since the previous point',
      point,
      null,
      eventNames(events, point.date, addDays(point.date, 1)),
    );
  }
  const { bars } = candleData(points, mode);
  const index = bars.findLastIndex((b) => b.time <= date);
  const bar = bars[Math.max(0, index)];
  if (!bar) return null;
  const next = bars[Math.max(0, index) + 1];
  const last = points.findLast((p) => p.date >= bar.time && (!next || p.date < next.time));
  return build(
    `${mode === 'week' ? 'Week of' : 'Month of'} ${dayText(bar.time, false)}`,
    bar.close,
    bar.close - bar.open,
    'over the candle',
    last,
    { high: bar.high, low: bar.low },
    eventNames(events, bar.time, next?.time ?? null),
  );
}

/**
 * Whether the rating is higher (1) or lower (-1) `offset` points after the day (before it when
 * `offset` is negative); 0 when equal or when there is no such point.
 */
export function trendBy(points: readonly DailyPoint[], date: string, offset: number): number {
  const at = snapPoint(points, date);
  if (!at) return 0;
  const other = points[Math.min(points.length - 1, Math.max(0, points.indexOf(at) + offset))];
  return other ? Math.sign(other.rating - at.rating) : 0;
}

/** The day under the shared crosshair, which chart it came from, and where to put the tooltip. */
export type Hover = {
  date: string;
  /** `pin` is a day chosen from outside the charts (a record): both charts draw their crosshair. */
  source: 'main' | 'indicator' | 'pin';
  /** Pixels from the left edge of the chart. */
  x: number;
  /** Width of the chart, for flipping the tooltip near the right edge. */
  width: number;
  /** Pixel row of the rating on the main chart, so the tooltip can keep clear of it. */
  y: number | null;
  /** Height of the main chart pane. */
  height: number;
  /** Whether the rating is higher (1) or lower (-1) a few points to the right and to the left. */
  trendRight: number;
  trendLeft: number;
};
