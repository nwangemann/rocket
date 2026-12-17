// The layout of the career arc: one column per season result of a playlist, oldest first.

import type { SeasonResultRow } from '../core/tracker/types.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import { badgeShape, type TierFamily } from './rankBadge.ts';

/** The drawing, in the units of its view box. */
export const CAREER = {
  width: 1000,
  height: 240,
  /** Room for the rating scale at the left. */
  left: 64,
  right: 12,
  /** The rating lines. */
  top: 12,
  lineBottom: 156,
  /** The match bars stand on `barBase`. */
  barBase: 214,
  barHeight: 44,
  /** The season names. */
  tickY: 232,
} as const;

const MAX_TICKS = 16;

export type CareerPoint = {
  season: number;
  x: number;
  y: number | null;
  peakY: number | null;
  /** Height of the match bar. */
  bar: number;
  family: TierFamily;
  soFar: boolean;
  /** The short season name under the column, on the columns that carry one. */
  tick: string | null;
  /** The column in words, for hover. */
  title: string;
};

export type XY = { x: number; y: number };

export type CareerArc = {
  points: CareerPoint[];
  /** Runs of final ratings; a missing rating breaks the line. */
  lines: XY[][];
  peakLines: XY[][];
  barWidth: number;
  /** The ratings at the bottom and top of the line area. */
  scale: { low: number; high: number };
  description: string;
};

/** The season being played: the newest one any snapshot is in. */
export function currentSeason(snapshots: readonly { season: number | null }[]): number | null {
  const seasons = snapshots.flatMap((s) => (s.season === null ? [] : [s.season]));
  return seasons.length === 0 ? null : Math.max(...seasons);
}

function runs(points: readonly { x: number; y: number | null }[]): XY[][] {
  const lines: XY[][] = [];
  let line: XY[] = [];
  for (const { x, y } of points) {
    if (y === null) {
      line = [];
      continue;
    }
    if (line.length === 0) lines.push(line);
    line.push({ x, y });
  }
  return lines;
}

function shortName(season: number): string {
  return season <= 14 ? `L${season}` : `S${season - 14}`;
}

function name(season: number, soFar: boolean): string {
  return soFar ? `${seasonLabel(season)} so far` : seasonLabel(season);
}

function describeArc(rows: readonly SeasonResultRow[], current: number | null): string {
  const rated = rows.flatMap((r) => (r.rating === null ? [] : [{ ...r, rating: r.rating }]));
  const first = rated[0];
  const last = rated.at(-1);
  if (!first || !last) return '';
  const said = (season: number) => name(season, season === current);
  let text =
    `${rows.length} seasons, ${seasonLabel(rows[0]?.season ?? 0)} to ` +
    `${said(rows.at(-1)?.season ?? 0)}. Final rating ${first.rating} in ${said(first.season)}, ` +
    `${last.rating} in ${said(last.season)}.`;
  const peak = rows
    .flatMap((r) => (r.seasonPeak === null ? [] : [{ season: r.season, rating: r.seasonPeak }]))
    .toSorted((a, b) => b.rating - a.rating)[0];
  if (peak) text += ` Highest season peak ${peak.rating}, in ${seasonLabel(peak.season)}.`;
  return text;
}

/** Null with fewer than two rated seasons: one point is not a career. */
export function careerArc(
  results: readonly SeasonResultRow[],
  playlistId: number,
  current: number | null,
): CareerArc | null {
  const rows = results
    .filter((r) => r.playlistId === playlistId)
    .toSorted((a, b) => a.season - b.season);
  if (rows.filter((r) => r.rating !== null).length < 2) return null;

  const values = rows.flatMap((r) => [r.rating, r.seasonPeak]).filter((v) => v !== null);
  const low = Math.min(...values);
  const high = Math.max(...values);
  const yOf = (value: number) =>
    high === low
      ? (CAREER.top + CAREER.lineBottom) / 2
      : CAREER.lineBottom - ((value - low) / (high - low)) * (CAREER.lineBottom - CAREER.top);

  const slot = (CAREER.width - CAREER.left - CAREER.right) / rows.length;
  const most = Math.max(1, ...rows.map((r) => r.matchesPlayed ?? 0));
  const every = Math.ceil(rows.length / MAX_TICKS);

  const points = rows.map((r, i): CareerPoint => {
    const soFar = r.season === current;
    const facts = [
      r.rating === null ? 'no rating' : String(r.rating),
      r.seasonPeak === null ? null : `peak ${r.seasonPeak}`,
      r.matchesPlayed === null ? null : `${r.matchesPlayed} matches`,
    ].filter((f) => f !== null);
    return {
      season: r.season,
      x: CAREER.left + slot * (i + 0.5),
      y: r.rating === null ? null : yOf(r.rating),
      peakY: r.seasonPeak === null ? null : yOf(r.seasonPeak),
      bar: ((r.matchesPlayed ?? 0) / most) * CAREER.barHeight,
      family: badgeShape(r.tierId ?? 0, r.divisionId).family,
      soFar,
      tick: (rows.length - 1 - i) % every === 0 ? shortName(r.season) : null,
      title: `${seasonLabel(r.season)}${soFar ? ', so far' : ''}: ${facts.join(', ')}`,
    };
  });

  return {
    points,
    lines: runs(points.map(({ x, y }) => ({ x, y }))),
    peakLines: runs(points.map(({ x, peakY }) => ({ x, y: peakY }))),
    barWidth: Math.min(36, slot * 0.6),
    scale: { low, high },
    description: describeArc(rows, current),
  };
}
