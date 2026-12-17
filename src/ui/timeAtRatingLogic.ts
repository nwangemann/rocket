// Time at rating on the screen: the days the main chart shows, the bar lengths of the side
// histogram and the words of the tier share bar.

import { addDays } from '../core/analytics/dates.ts';
import type { BandDays, TierShare } from '../core/analytics/timeAtRating.ts';
import type { RatingPoint } from '../core/analytics/types.ts';
import { tierName } from '../core/tracker/constants.ts';
import { logicalToWindow, type CalendarAxis, type LogicalRange } from './calendarAxis.ts';

/** The longest bar takes this share of the plot's width. */
export const HISTOGRAM_SHARE = 0.15;

export type ShownDays = { from: string; to: string };

/** The first and last calendar day the chart shows. */
export function shownDays(axis: CalendarAxis, range: LogicalRange): ShownDays {
  const window = logicalToWindow(axis, range);
  return {
    from: addDays(axis.first, Math.max(0, Math.round(window.start))),
    to: addDays(axis.first, Math.round(window.end)),
  };
}

/** The points on the days shown; all of them before the chart has a range. */
export function pointsShown<T extends RatingPoint>(
  points: readonly T[],
  shown: ShownDays | null,
): T[] {
  if (!shown) return [...points];
  return points.filter((p) => p.date >= shown.from && p.date <= shown.to);
}

export type HistogramBar = { low: number; high: number; length: number };

/** One bar per band, from `band` to `band + 10`, the longest `HISTOGRAM_SHARE` of the width. */
export function histogramBars(
  bands: readonly BandDays[],
  width: number,
  bandWidth = 10,
): HistogramBar[] {
  const most = Math.max(0, ...bands.map((b) => b.days));
  if (most === 0) return [];
  return bands.map((b) => ({
    low: b.band,
    high: b.band + bandWidth,
    length: (b.days / most) * width * HISTOGRAM_SHARE,
  }));
}

export type TierShareRow = { tierId: number; name: string; share: number };

export const tierShareRows = (tiers: readonly TierShare[]): TierShareRow[] =>
  tiers.filter((t) => t.share > 0).map((t) => ({ ...t, name: tierName(t.tierId) }));

/** `Diamond III 60%, Diamond II 40%`. */
export const tierShareText = (rows: readonly TierShareRow[]): string =>
  rows.map((r) => `${r.name} ${r.share}%`).join(', ');
