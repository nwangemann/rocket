// What the "Where you stand" panel shows: the population curve's geometry and its text.

import { ladderIndex, type Population } from '../core/analytics/population.ts';
import { rankLabel } from '../core/analytics/sessionReport.ts';
import { badgeShape, type TierFamily } from './rankBadge.ts';
import { topPercent } from './tilesLogic.ts';

const numbers = new Intl.NumberFormat('en-US');

/** One tier's stretch of the filled area, coloured by its family. */
export type CurveBand = { tierId: number; family: TierFamily; points: string };

/** A family's name under the axis, centred on its tiers. */
export type FamilyTick = { family: TierFamily; label: string; x: number };

export type Dot = { x: number; y: number };

export type TrailDot = Dot & { opacity: number; label: string };

export type CurveShape = {
  /** The top edge of the area, for the outline. */
  line: string;
  bands: CurveBand[];
  ticks: FamilyTick[];
  /** The player's place in the latest distribution; null without a rank or outside the rows. */
  marker: Dot | null;
  /** Earlier places, oldest first, on the latest curve; older ones fainter. */
  trail: TrailDot[];
};

const FAMILY_LABELS: Record<TierFamily, string> = {
  unranked: 'Unranked',
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  platinum: 'Platinum',
  diamond: 'Diamond',
  champion: 'Champion',
  'grand-champion': 'GC',
  supersonic: 'SSL',
};

const fmt = (n: number) => n.toFixed(1);

/**
 * The curve in a `width` × `height` box: the rows in ladder order, evenly spaced across, players
 * up the side with the largest bucket at the top.
 */
export function curveShape(population: Population, width: number, height: number): CurveShape {
  const { rows } = population;
  const max = Math.max(1, ...rows.map((r) => r.players));
  const step = rows.length > 1 ? width / (rows.length - 1) : 0;
  const xs = rows.map((_, i) => (rows.length > 1 ? i * step : width / 2));
  const ys = rows.map((r) => height - (r.players / max) * height);
  const at = new Map(rows.map((r, i) => [ladderIndex(r.tierId, r.division), i]));
  const dot = (tierId: number, division: number): Dot | null => {
    const i = at.get(ladderIndex(tierId, division));
    return i === undefined ? null : { x: xs[i] ?? 0, y: ys[i] ?? 0 };
  };

  const line = rows.map((_, i) => `${fmt(xs[i] ?? 0)},${fmt(ys[i] ?? 0)}`).join(' ');

  // Each tier runs from its first row to the next tier's first row, so the bands meet.
  const bands: CurveBand[] = [];
  let start = 0;
  for (let i = 1; i <= rows.length; i++) {
    const tierId = rows[start]?.tierId ?? 0;
    if (i < rows.length && rows[i]?.tierId === tierId) continue;
    const end = Math.min(i, rows.length - 1);
    const top: string[] = [];
    for (let j = start; j <= end; j++) top.push(`${fmt(xs[j] ?? 0)},${fmt(ys[j] ?? 0)}`);
    const x0 = fmt(xs[start] ?? 0);
    const x1 = fmt(xs[end] ?? 0);
    bands.push({
      tierId,
      family: badgeShape(tierId, null).family,
      points: `${x0},${height} ${top.join(' ')} ${x1},${height}`,
    });
    start = i;
  }

  const spans = new Map<TierFamily, { from: number; to: number }>();
  rows.forEach((row, i) => {
    const family = badgeShape(row.tierId, null).family;
    const span = spans.get(family);
    const x = xs[i] ?? 0;
    if (span) span.to = x;
    else spans.set(family, { from: x, to: x });
  });
  const ticks = [...spans].map(([family, span]) => ({
    family,
    label: FAMILY_LABELS[family],
    x: (span.from + span.to) / 2,
  }));

  const marker = population.marker
    ? dot(population.marker.tierId, population.marker.division)
    : null;
  const count = population.trail.length;
  const trail = population.trail.flatMap((place, i) => {
    const d = dot(place.tierId, place.division);
    if (!d) return [];
    const opacity = 0.15 + (0.45 * (i + 1)) / Math.max(1, count);
    return [
      { ...d, opacity, label: `${place.localDate}: ${rankLabel(place.tierId, place.division)}` },
    ];
  });

  return { line, bands, ticks, marker, trail };
}

/** `62.5% of players are below you`; null without a marker or a share. */
export function belowLine(population: Population): string | null {
  const share = population.marker?.shareBelow;
  if (share === undefined || share === null) return null;
  return `${share.toFixed(1)}% of players are below you`;
}

/** `Tracker: Top 20%`, as the hero shows it; null when Tracker gave no percentile. */
export function trackerLine(percentile: number | null): string | null {
  const top = topPercent(percentile);
  return top === null ? null : `Tracker: ${top}`;
}

/** What the curve shows, for screen readers. */
export function curveLabel(population: Population): string {
  const players = `${numbers.format(population.total)} players by tier and division`;
  const { marker } = population;
  return marker ? `${players}; you are ${rankLabel(marker.tierId, marker.division)}` : players;
}

/** The line under the curve: its date and size, and how many earlier places the trail holds. */
export function sourceLine(population: Population): string {
  const n = population.trail.length;
  const trail =
    n === 0 ? '' : `; faint dots: your place at the ${n} earlier ${n === 1 ? 'sync' : 'syncs'}`;
  return `${numbers.format(population.total)} players on ${population.localDate}${trail}.`;
}
