// Pure helpers that turn the series into what the chart draws.

import { bollinger } from '../core/analytics/bollinger.ts';
import { candles } from '../core/analytics/candles.ts';
import { dailyChanges } from '../core/analytics/dailyChanges.ts';
import { dailyMatches } from '../core/analytics/dailyMatches.ts';
import { addDays, daysBetween } from '../core/analytics/dates.ts';
import { drawdown } from '../core/analytics/drawdown.ts';
import { sma } from '../core/analytics/sma.ts';
import type { DailyPoint, SeasonFloors, TierFloor } from '../core/analytics/types.ts';
import type { DayResult, SeasonMarker } from '../core/api/types.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import { slotOf } from './calendarAxis.ts';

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

/** The longest stretch without a point, in days, that an average is drawn across. */
export const MAX_AVERAGE_GAP = 14;

/** A point of a moving average or a band. `gap`: the line stops here, before a long gap. */
export type AveragePoint = LinePoint & { gap?: true };

/**
 * Values aligned with the points, as a line without the empty start that breaks over long gaps.
 * On candles each one takes the last value inside it, and a line breaks when the step from one
 * candle to the next goes over a long gap.
 */
function averageLine(
  points: readonly DailyPoint[],
  values: readonly (number | null)[],
  mode: ChartMode,
): AveragePoint[] {
  const out: AveragePoint[] = [];
  let broken = false;
  points.forEach((point, i) => {
    const value = values[i];
    const before = points[i - 1];
    if (before && daysBetween(before.date, point.date) > MAX_AVERAGE_GAP) broken = true;
    if (value === null || value === undefined) return;
    const time = slotOf(point.date, mode);
    const last = out.at(-1);
    if (last?.time === time) {
      last.value = value;
      // A gap inside a candle belongs to the step that leads to it.
      const previous = out.at(-2);
      if (broken && previous) previous.gap = true;
    } else {
      if (broken && last) last.gap = true;
      out.push({ time, value });
    }
    broken = false;
  });
  return out;
}

/** A simple moving average over the last n points ("active days"). */
export function maLine(
  points: readonly DailyPoint[],
  n: number,
  mode: ChartMode = 'line',
): AveragePoint[] {
  return averageLine(points, sma(points, n), mode);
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

/**
 * Where each season's floors begin on the chart: the first drawn time on or after the season's
 * first day, or for candles the bucket that holds it. The first season runs from the left edge.
 * `times` are the drawn points or candles, ascending.
 */
export function floorSteps(
  seasons: readonly SeasonFloors[],
  times: readonly string[],
  mode: ChartMode,
): { time: string | null; floors: readonly TierFloor[] }[] {
  const out: { time: string | null; floors: readonly TierFloor[] }[] = [];
  seasons.forEach(({ from, floors }, i) => {
    const time =
      i === 0
        ? null
        : mode === 'line'
          ? times.find((t) => t >= from)
          : times.findLast((t) => t <= from);
    if (time === undefined) return;
    // Two seasons in one candle: the later one's floors are drawn from it.
    if (out.at(-1)?.time === time) out.pop();
    out.push({ time, floors });
  });
  return out;
}

/** The text alternative of the canvas. */
export function chartSummary(playlist: string, points: readonly DailyPoint[]): string {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return `${playlist} rating chart, no data`;
  const rated = points.map((p) => p.rating);
  return `${playlist} rating chart: ${points.length} active days from ${first.date} to ${last.date}, from ${first.rating} to ${last.rating}, low ${Math.min(...rated)}, high ${Math.max(...rated)}.`;
}

export type BandLines = { upper: AveragePoint[]; mean: AveragePoint[]; lower: AveragePoint[] };

/** Bollinger bands over the last 20 points, plus and minus two standard deviations. */
export function bandLines(points: readonly DailyPoint[], mode: ChartMode = 'line'): BandLines {
  const bands = bollinger(points, 20, 2);
  const line = (key: 'upper' | 'mean' | 'lower') =>
    averageLine(
      points,
      bands.map((band) => band?.[key] ?? null),
      mode,
    );
  return { upper: line('upper'), mean: line('mean'), lower: line('lower') };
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

/** Matches played up to each sync from the one before; syncs where that is unknown are left out. */
export function matchesLine(
  points: readonly DailyPoint[],
  markers: readonly SeasonMarker[],
): LinePoint[] {
  return dailyMatches(points, markers).flatMap(({ date, matches }) =>
    matches === null ? [] : [{ time: date, value: matches }],
  );
}

/** The rating change of every point from the one before. */
export function changeLine(points: readonly DailyPoint[]): LinePoint[] {
  return dailyChanges(points).map(({ date, change }) => ({ time: date, value: change }));
}

/** The raw percentile of each sync that has one. */
export function percentileLine(points: readonly DailyPoint[]): LinePoint[] {
  return points.flatMap(({ date, percentile }) =>
    percentile === null ? [] : [{ time: date, value: percentile }],
  );
}

/** Days a win rate looks back over, and the matches it needs in them. */
const WIN_RATE_DAYS = 30;
const WIN_RATE_MIN_MATCHES = 20;

export type WinRatePoint = LinePoint & { matches: number; estimated: boolean };

/**
 * At each sync point, the wins over the matches of the intervals ending in the last 30 days, as a
 * whole percentage. Left out with fewer than 20 matches in the window; `estimated` when any
 * interval in it was estimated.
 */
export function winRateLine(results: readonly DayResult[]): WinRatePoint[] {
  const sorted = results.toSorted((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return sorted.flatMap(({ date }) => {
    const from = addDays(date, -WIN_RATE_DAYS);
    const window = sorted.filter((r) => r.date > from && r.date <= date);
    const wins = window.reduce((sum, r) => sum + r.wins, 0);
    const matches = window.reduce((sum, r) => sum + r.wins + r.losses, 0);
    if (matches < WIN_RATE_MIN_MATCHES) return [];
    return [
      {
        time: date,
        value: Math.round((100 * wins) / matches),
        matches,
        estimated: window.some((r) => r.source === 'estimated'),
      },
    ];
  });
}

/** The tooltip line for a day of the win rate, or null when that day has none. */
export function winRateText(line: readonly WinRatePoint[], date: string): string | null {
  const at = line.find((p) => p.time === date);
  if (!at) return null;
  return `Win rate ${at.value}% over ${at.matches} matches${at.estimated ? ', estimated' : ''}`;
}

/** What the chart under the rating chart can show. */
export type Indicator = 'drawdown' | 'matches' | 'change' | 'percentile' | 'winrate';

export const INDICATORS: readonly {
  id: Indicator;
  label: string;
  heading: string;
  summary: string;
}[] = [
  {
    id: 'drawdown',
    label: 'Drawdown',
    heading: 'Drawdown from peak',
    summary: 'how far the rating is below its highest point so far',
  },
  {
    id: 'matches',
    label: 'Matches',
    heading: 'Matches played',
    summary: 'matches played between one sync and the next',
  },
  {
    id: 'change',
    label: 'Daily change',
    heading: 'Daily change',
    summary: 'the rating change from the previous point',
  },
  {
    id: 'percentile',
    label: 'Percentile',
    heading: 'Percentile',
    summary: 'the share of players rated lower at each sync, higher is better',
  },
  {
    id: 'winrate',
    label: 'Win rate',
    heading: 'Win rate, last 30 days',
    summary: 'the share of matches won over the 30 days up to each sync, partly estimated',
  },
];

export function indicatorLine(
  id: Indicator,
  points: readonly DailyPoint[],
  markers: readonly SeasonMarker[],
  results: readonly DayResult[] = [],
): LinePoint[] {
  if (id === 'winrate') return winRateLine(results);
  if (id === 'matches') return matchesLine(points, markers);
  if (id === 'change') return changeLine(points);
  if (id === 'percentile') return percentileLine(points);
  return drawdownLine(points);
}
