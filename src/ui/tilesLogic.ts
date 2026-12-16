// What the summary tiles say, as plain data (design section 10, item 4).

import type { OverviewSnapshot } from '../core/api/types.ts';
import { drawdown } from '../core/analytics/drawdown.ts';
import { tierFloors } from '../core/analytics/tierFloors.ts';
import { tierProgress } from '../core/analytics/tierProgress.ts';
import { periodDelta } from '../core/analytics/periodDelta.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import { DIVISION_NAMES, seasonLabel, tierName } from '../core/tracker/constants.ts';
import type { AllTimePeakRow } from '../core/tracker/types.ts';

export type Tone = 'up' | 'down' | 'neutral';

export type Tile = {
  id: string;
  label: string;
  value: string;
  detail: string | null;
  tone: Tone;
  /** The series starts after the period would have: marked with a dagger. */
  partial: boolean;
  /** A rank badge shown with the tile. */
  badge?: { tierId: number; divisionId: number | null };
  /** How far the rating sits between this tier's floor and the next tier's, 0 to 1. */
  progress?: number | null;
};

export const PARTIAL_NOTE =
  'Partial: the history starts later than this period, so it counts from the first point.';

const CHANGE_PERIODS: readonly { id: string; label: string; days: number }[] = [
  { id: 'change-7', label: '7-day change', days: 7 },
  { id: 'change-30', label: '30-day change', days: 30 },
  { id: 'change-90', label: '90-day change', days: 90 },
  { id: 'change-365', label: '1-year change', days: 365 },
];

const MINUS = '−';

/** `+12`, `−8` (a real minus sign) or `0`. */
export function signed(value: number): string {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${MINUS}${Math.abs(value)}`;
  return '0';
}

export function toneOf(value: number): Tone {
  return value > 0 ? 'up' : value < 0 ? 'down' : 'neutral';
}

/** `Diamond II, Division III`; the unranked tier has no division. */
export function rankText(tierId: number | null, divisionId: number | null): string {
  if (tierId === null) return 'Rank unknown';
  if (tierId === 0 || divisionId === null) return tierName(tierId);
  return `${tierName(tierId)}, ${DIVISION_NAMES[divisionId] ?? `Division ${divisionId + 1}`}`;
}

export type TileInput = {
  points: readonly DailyPoint[];
  /** The latest sync's snapshot of this playlist, when there is one. */
  snapshot: OverviewSnapshot | null;
  peak: AllTimePeakRow | null;
};

/**
 * The tiles of one playlist. Periods count back from the date of the last point, not from the
 * clock, so a series that has not been synced for a while still reads as of its own last day.
 */
export function buildTiles({ points, snapshot, peak }: TileInput): Tile[] {
  const last = points.at(-1);
  const rating = snapshot?.rating ?? last?.rating ?? null;
  const tierId = snapshot ? snapshot.tierId : (last?.tierId ?? null);
  const divisionId = snapshot ? snapshot.divisionId : (last?.divisionId ?? null);

  const tiles: Tile[] = [
    {
      id: 'current',
      label: 'Current rating',
      value: rating === null ? '—' : String(rating),
      detail: rating === null ? null : rankText(tierId, divisionId),
      tone: 'neutral',
      partial: false,
      ...(rating !== null && tierId !== null
        ? {
            badge: { tierId, divisionId },
            progress: tierProgress(rating, tierId, tierFloors(points)),
          }
        : {}),
    },
  ];

  for (const { id, label, days } of CHANGE_PERIODS) {
    const change = last ? periodDelta(points, days, last.date) : null;
    tiles.push({
      id,
      label,
      value: change && points.length > 1 ? signed(change.delta) : '—',
      detail: change && points.length > 1 ? `since ${change.from.date}` : null,
      tone: change && points.length > 1 ? toneOf(change.delta) : 'neutral',
      partial: change !== null && points.length > 1 && change.partial,
    });
  }

  const summary = drawdown(points).summary;
  tiles.push({
    id: 'drawdown',
    label: 'Drawdown from peak',
    value: summary ? signed(summary.current) : '—',
    detail: !summary
      ? null
      : summary.current === 0
        ? `At the peak of ${summary.peakRating}`
        : `Peak ${summary.peakRating}, ${summary.daysSincePeak} days ago`,
    tone: summary ? toneOf(summary.current) : 'neutral',
    partial: false,
  });

  tiles.push({
    id: 'peak',
    label: 'All-time peak',
    value: peak?.rating == null ? '—' : String(peak.rating),
    detail:
      peak?.rating == null
        ? null
        : `${rankText(peak.tierId, peak.divisionId)}${peak.season === null ? '' : `, ${seasonLabel(peak.season)}`}`,
    tone: 'neutral',
    partial: false,
    ...(peak?.rating != null && peak.tierId !== null
      ? { badge: { tierId: peak.tierId, divisionId: peak.divisionId } }
      : {}),
  });

  return tiles;
}
