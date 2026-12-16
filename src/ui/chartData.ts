// Pure helpers that turn the series into what the chart draws.

import { bollinger } from '../core/analytics/bollinger.ts';
import { candles } from '../core/analytics/candles.ts';
import { addDays } from '../core/analytics/dates.ts';
import { drawdown } from '../core/analytics/drawdown.ts';
import { sma } from '../core/analytics/sma.ts';
import type { DailyPoint, TierFloor } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import { seasonLabel, tierName } from '../core/tracker/constants.ts';

export type ChartMode = 'line' | 'week' | 'month';

export const MODES: readonly { id: ChartMode; label: string }[] = [
  { id: 'line', label: 'Line' },
  { id: 'week', label: 'Weekly candles' },
  { id: 'month', label: 'Monthly candles' },
];

export type Range = '1M' | '3M' | '6M' | '1Y' | 'All';

export const RANGES: readonly Range[] = ['1M', '3M', '6M', '1Y', 'All'];

export const DEFAULT_RANGE: Range = '3M';

const RANGE_DAYS: Readonly<Record<Exclude<Range, 'All'>, number>> = {
  '1M': 30,
  '3M': 91,
  '6M': 182,
  '1Y': 365,
};

/** The first and last day to show. The data is always the full series; this is only the view. No range (the window was set by hand) gives null. */
export function visibleRange(
  points: readonly { date: string }[],
  range: Range | null,
): { from: string; to: string } | null {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last || range === null) return null;
  if (range === 'All') return { from: first.date, to: last.date };
  const from = addDays(last.date, -RANGE_DAYS[range]);
  return { from: from < first.date ? first.date : from, to: last.date };
}

export type LinePoint = { time: string; value: number };

export function ratingLine(points: readonly DailyPoint[]): LinePoint[] {
  return points.map((p) => ({ time: p.date, value: p.rating }));
}

/** A simple moving average over the last n points ("active days"), without the empty start. */
export function maLine(points: readonly DailyPoint[], n: number): LinePoint[] {
  const out: LinePoint[] = [];
  sma(points, n).forEach((value, i) => {
    const point = points[i];
    if (value !== null && point) out.push({ time: point.date, value });
  });
  return out;
}

export type ChartMarker = { time: string; text: string };

/**
 * One marker per season, placed on the first point on or after the date the season was first
 * seen (a marker needs a point to sit on). Seasons that began after the last point are left out.
 */
export function seasonChartMarkers(
  markers: readonly SeasonMarker[],
  points: readonly { date: string }[],
): ChartMarker[] {
  const out: ChartMarker[] = [];
  for (const marker of markers) {
    const at = points.find((p) => p.date >= marker.date);
    if (at) out.push({ time: at.date, text: seasonLabel(marker.season) });
  }
  return out.toSorted((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
}

export function floorLabel(floor: TierFloor): string {
  return tierName(floor.tierId);
}

/** The text alternative of the canvas. */
export function chartSummary(playlist: string, points: readonly DailyPoint[]): string {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return `${playlist} rating chart, no data`;
  const rated = points.map((p) => p.rating);
  return `${playlist} rating chart: ${points.length} active days from ${first.date} to ${last.date}, from ${first.rating} to ${last.rating}, low ${Math.min(...rated)}, high ${Math.max(...rated)}.`;
}

export type BandLines = { upper: LinePoint[]; mean: LinePoint[]; lower: LinePoint[] };

/** Bollinger bands over the last 20 points, plus and minus two standard deviations. */
export function bandLines(points: readonly DailyPoint[]): BandLines {
  const out: BandLines = { upper: [], mean: [], lower: [] };
  bollinger(points, 20, 2).forEach((band, i) => {
    const point = points[i];
    if (!band || !point) return;
    out.upper.push({ time: point.date, value: band.upper });
    out.mean.push({ time: point.date, value: band.mean });
    out.lower.push({ time: point.date, value: band.lower });
  });
  return out;
}

export type CandleBar = { time: string; open: number; high: number; low: number; close: number };
export type ActivityBar = { time: string; value: number };

/** Candles for the chart, and the count of active days in each bucket for the histogram. */
export function candleData(
  points: readonly DailyPoint[],
  unit: 'week' | 'month',
): { bars: CandleBar[]; activity: ActivityBar[] } {
  const buckets = candles(points, unit);
  return {
    bars: buckets.map(({ time, open, high, low, close }) => ({ time, open, high, low, close })),
    activity: buckets.map((c) => ({ time: c.time, value: c.activeDays })),
  };
}

/**
 * Season markers on candles: each sits on the candle whose bucket holds the date the season was
 * first seen (the last candle starting on or before it). Dates before the first candle are left out.
 */
export function seasonCandleMarkers(
  markers: readonly SeasonMarker[],
  bars: readonly { time: string }[],
): ChartMarker[] {
  const out: ChartMarker[] = [];
  for (const marker of markers) {
    const at = bars.findLast((bar) => bar.time <= marker.date);
    if (at) out.push({ time: at.time, text: seasonLabel(marker.season) });
  }
  return out.toSorted((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
}

export function drawdownLine(points: readonly DailyPoint[]): LinePoint[] {
  return drawdown(points).points.map((p) => ({ time: p.date, value: p.dd }));
}
