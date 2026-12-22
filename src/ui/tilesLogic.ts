// What the summary tiles say, as plain data.

import type { FormResult } from '../core/analytics/form.ts';
import type { OverviewSnapshot } from '../core/api/types.ts';
import { drawdown } from '../core/analytics/drawdown.ts';
import { headline } from '../core/analytics/headline.ts';
import { currentFloors, playlistFloors } from '../core/analytics/seasonFloors.ts';
import { tierProgress } from '../core/analytics/tierProgress.ts';
import { periodDelta } from '../core/analytics/periodDelta.ts';
import type { DailyPoint, SeasonStart, Standing } from '../core/analytics/types.ts';
import { DIVISION_NAMES, seasonLabel, tierName } from '../core/tracker/constants.ts';
import type { AllTimePeakRow } from '../core/tracker/types.ts';
import { gaugePercent } from './gauge.ts';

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
  /** The floors of this tier and the next, which `progress` is measured between. */
  floors?: { from: number; to: number; estimated: boolean } | null;
  /** `Top 20%`, from the latest sync's percentile; null when Tracker gave none. */
  top?: string | null;
  /** The current run of wins or losses; null when there is none. */
  streak?: Streak | null;
  /** The latest results, oldest first, as pips; null with fewer than `FORM_MIN`. */
  form?: Form | null;
  /** What stands out, in up to three sentences. */
  headline?: readonly string[];
};

export type Streak = {
  /** `W3` or `L2`. */
  text: string;
  /** For screen readers: `3 wins in a row`. */
  spoken: string;
  tone: Tone;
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

/** Tracker's percentile is the share of players below, so `Top X%` is the rest, at least 1. */
export function topPercent(percentile: number | null): string | null {
  if (percentile === null) return null;
  return `Top ${Math.max(1, Math.round(100 - percentile))}%`;
}

/** A positive count is a run of wins, a negative one of losses; 0 or unknown is no streak. */
export function streakOf(winStreak: number | null): Streak | null {
  if (!winStreak) return null;
  const count = Math.abs(winStreak);
  const won = winStreak > 0;
  const noun = won ? (count === 1 ? 'win' : 'wins') : count === 1 ? 'loss' : 'losses';
  return {
    text: `${won ? 'W' : 'L'}${count}`,
    spoken: `${count} ${noun} in a row`,
    tone: toneOf(winStreak),
  };
}

/** `Diamond II, Division III`; the unranked tier has no division. */
export function rankText(tierId: number | null, divisionId: number | null): string {
  if (tierId === null) return 'Rank unknown';
  if (tierId === 0 || divisionId === null) return tierName(tierId);
  return `${tierName(tierId)}, ${DIVISION_NAMES[divisionId] ?? `Division ${divisionId + 1}`}`;
}

/** Fewer results than this are not shown as a form guide. */
export const FORM_MIN = 3;

export type Form = {
  results: readonly FormResult[];
  /** `Last 5 matches, oldest first: win, win, loss, win, win. 4 wins, 1 loss.` */
  spoken: string;
};

const count = (n: number, word: string, many: string) => `${n} ${n === 1 ? word : many}`;

/** The form guide of the hero; null with fewer than `FORM_MIN` results. */
export function formOf(results: readonly FormResult[]): Form | null {
  if (results.length < FORM_MIN) return null;
  const wins = results.filter((r) => r === 'win').length;
  const losses = results.length - wins;
  return {
    results,
    spoken:
      `Last ${results.length} matches, oldest first: ${results.join(', ')}. ` +
      `${count(wins, 'win', 'wins')}, ${count(losses, 'loss', 'losses')}.`,
  };
}

export type TileInput = {
  /** The playlist, for its ladder; without one the floors are estimated from the history. */
  playlistId?: number;
  points: readonly DailyPoint[];
  /** The latest results of this playlist, oldest first. */
  form?: readonly FormResult[];
  /** The latest sync's snapshot of this playlist, when there is one. */
  snapshot: OverviewSnapshot | null;
  peak: AllTimePeakRow | null;
  /** The day each season began; the floors are worked out season by season. */
  seasonMarkers?: readonly SeasonStart[];
};

/** Where the playlist stands for the floors: the snapshot's rank and its points to the next division. */
export function standingOf(snapshot: OverviewSnapshot | null): Standing | null {
  if (!snapshot || snapshot.rating === null || snapshot.tierId === null) return null;
  return {
    rating: snapshot.rating,
    tierId: snapshot.tierId,
    divisionId: snapshot.divisionId,
    toNextDivision: snapshot.toNextDivision,
    toPreviousDivision: snapshot.toPreviousDivision,
  };
}

/**
 * The tiles of one playlist. Periods count back from the date of the last point, not from the
 * clock, so a series that has not been synced for a while still reads as of its own last day.
 */
export function buildTiles({
  playlistId,
  points,
  snapshot,
  peak,
  form,
  seasonMarkers = [],
}: TileInput): Tile[] {
  const last = points.at(-1);
  const rating = snapshot?.rating ?? last?.rating ?? null;
  const tierId = snapshot ? snapshot.tierId : (last?.tierId ?? null);
  const divisionId = snapshot ? snapshot.divisionId : (last?.divisionId ?? null);

  const { seasons, estimated } = playlistFloors(
    playlistId ?? null,
    points,
    seasonMarkers,
    standingOf(snapshot),
  );
  const tiers = currentFloors(seasons);
  const progress = rating !== null && tierId !== null ? tierProgress(rating, tierId, tiers) : null;
  const floorOf = (id: number) => tiers.find((floor) => floor.tierId === id)?.rating;
  const from = tierId === null ? undefined : floorOf(tierId);
  const to = tierId === null ? undefined : floorOf(tierId + 1);
  const floors =
    progress === null || from === undefined || to === undefined ? null : { from, to, estimated };
  const sentences = headline({
    points,
    progress:
      progress === null || tierId === null
        ? null
        : { percent: gaugePercent(progress), nextTier: tierName(tierId + 1), estimated },
    winStreak: snapshot?.winStreak ?? null,
  });

  const tiles: Tile[] = [
    {
      id: 'current',
      label: 'Current rating',
      value: rating === null ? '—' : String(rating),
      detail: rating === null ? null : rankText(tierId, divisionId),
      tone: 'neutral',
      partial: false,
      top: topPercent(snapshot?.percentile ?? null),
      streak: streakOf(snapshot?.winStreak ?? null),
      form: formOf(form ?? []),
      headline: sentences,
      ...(rating !== null && tierId !== null
        ? { badge: { tierId, divisionId }, progress, floors }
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
