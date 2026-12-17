// What the Playstyle panel shows: the radar's geometry and the table's text.

import {
  PLAYSTYLE_AXES,
  PLAYSTYLE_MIN,
  type MedianSplit,
  type Playstyle,
  type PlaystyleAxis,
  type RadarAxis,
} from '../core/analytics/playstyle.ts';
import { daysBetween } from '../core/analytics/dates.ts';
import type { TrendPoint } from '../core/analytics/playstyle.ts';
import { signedTenths } from './allocationLogic.ts';

export const AXIS_LABELS: Record<PlaystyleAxis, string> = {
  goals: 'Goals',
  assists: 'Assists',
  saves: 'Saves',
  shots: 'Shots',
  mvps: 'MVPs',
  shooting: 'Shooting %',
};

/** The line shown instead of the profile below the minimum. */
export function needsLine(intervals: number): string {
  return `Needs ${PLAYSTYLE_MIN} days on which only one playlist was played (${intervals} so far).`;
}

/** A rate: shooting as a whole percentage, the others per match with two decimals. */
export function rateText(axis: PlaystyleAxis, value: number | null): string {
  if (value === null) return '—';
  return axis === 'shooting' ? `${Math.round(value * 100)}%` : value.toFixed(2);
}

/** Recent against long-run as a signed whole percentage: `+12%`, `−8%`, `0%`. */
export function ratioText(ratio: number | null): string {
  if (ratio === null) return '—';
  const percent = Math.round((ratio - 1) * 100);
  if (percent > 0) return `+${percent}%`;
  if (percent < 0) return `−${-percent}%`;
  return '0%';
}

export type PlaystyleRow = {
  axis: PlaystyleAxis;
  label: string;
  longRun: string;
  recent: string;
  ratio: string;
  /** "When high" text, null when the split has too few intervals on a side (or for shooting). */
  split: { above: string; atOrBelow: string; label: string } | null;
};

const side = (change: number | null) => (change === null ? '—' : signedTenths(change));

function splitText(split: MedianSplit | undefined): PlaystyleRow['split'] {
  if (!split) return null;
  const above = side(split.above.change);
  const atOrBelow = side(split.atOrBelow.change);
  return {
    above,
    atOrBelow,
    label: `Rating change per match ${above} above the median (${split.above.intervals} days), ${atOrBelow} at or below (${split.atOrBelow.intervals} days)`,
  };
}

/** One row per axis, in the radar's order; an axis with no long-run is left out. */
export function playstyleRows(profile: Playstyle): PlaystyleRow[] {
  return PLAYSTYLE_AXES.flatMap((axis) => {
    const longRun = profile.longRun.rates[axis];
    if (longRun === null || longRun <= 0) return [];
    const radarAxis = profile.radar.find((a) => a.axis === axis);
    return [
      {
        axis,
        label: AXIS_LABELS[axis],
        longRun: rateText(axis, longRun),
        recent: profile.compared ? rateText(axis, profile.recent.rates[axis]) : '—',
        ratio: ratioText(radarAxis?.ratio ?? null),
        split: splitText(profile.splits.find((s) => s.stat === axis)),
      },
    ];
  });
}

export type RadarShape = {
  /** Spokes from the centre with their label position, one per axis, clockwise from the top. */
  spokes: { axis: PlaystyleAxis; x: number; y: number; labelX: number; labelY: number }[];
  /** The long-run ring (ratio 1) and the outer ring (ratio 2), as SVG points. */
  ring: string;
  outer: string;
  /** The recent polygon, null when not compared. */
  recent: string | null;
};

const point = (cx: number, cy: number, r: number, angle: number) =>
  [cx + r * Math.sin(angle), cy - r * Math.cos(angle)] as const;

const polygon = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

/** Radar geometry in a square of `size`: the outer ring is ratio 2, the long-run ring ratio 1. */
export function radarShape(axes: readonly RadarAxis[], size: number): RadarShape {
  const c = size / 2;
  const outerR = size * 0.36;
  const angle = (i: number) => (2 * Math.PI * i) / axes.length;
  const at = (i: number, ratio: number) => point(c, c, (outerR * ratio) / 2, angle(i));
  const spokes = axes.map((a, i) => {
    const [x, y] = at(i, 2);
    const [labelX, labelY] = point(c, c, outerR + size * 0.08, angle(i));
    return { axis: a.axis, x, y, labelX, labelY };
  });
  const compared = axes.length > 0 && axes.every((a) => a.ratio !== null);
  return {
    spokes,
    ring: polygon(axes.map((_, i) => at(i, 1))),
    outer: polygon(axes.map((_, i) => at(i, 2))),
    recent: compared ? polygon(axes.map((a, i) => at(i, a.ratio ?? 0))) : null,
  };
}

export type Spark = {
  axis: PlaystyleAxis;
  label: string;
  /** The line as SVG points; empty with fewer than two points. */
  line: string;
  /** Height of the long-run guide. */
  guideY: number;
  /** The last rolling value as text. */
  last: string;
  /** Read-out for assistive technology. */
  description: string;
};

/**
 * One sparkline per axis with a long-run above 0, on a shared calendar x axis from `from` to `to`
 * in a box of `width` by `height`; each line has its own y range, which takes in the long run.
 */
export function sparks(
  profile: Playstyle,
  from: string,
  to: string,
  width: number,
  height: number,
): Spark[] {
  const span = Math.max(1, daysBetween(from, to));
  const pad = 3;
  const x = (date: string) => (daysBetween(from, date) / span) * width;
  return PLAYSTYLE_AXES.flatMap((axis) => {
    const longRun = profile.longRun.rates[axis];
    if (longRun === null || longRun <= 0) return [];
    const points: readonly TrendPoint[] = profile.trends[axis];
    const values = [longRun, ...points.map((p) => p.value)];
    const low = Math.min(...values);
    const high = Math.max(...values);
    const range = high - low || 1;
    const y = (v: number) => pad + (height - 2 * pad) * (1 - (v - low) / range);
    const lastPoint = points.at(-1);
    const last = rateText(axis, lastPoint?.value ?? null);
    return [
      {
        axis,
        label: AXIS_LABELS[axis],
        line:
          points.length < 2
            ? ''
            : points.map((p) => `${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join(' '),
        guideY: y(longRun),
        last,
        description: lastPoint
          ? `${AXIS_LABELS[axis]}, 30-day rate: ${last} on ${lastPoint.date}, long run ${rateText(axis, longRun)}`
          : `${AXIS_LABELS[axis]}: no 30-day window with 5 days yet`,
      },
    ];
  });
}
