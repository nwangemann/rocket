// Parsers from Tracker Network JSON (unknown) to typed rows. Null-safe: a missing or null
// field becomes null, and nothing here throws on odd input.

import { DIVISION_NAMES, TIER_NAMES } from './constants.ts';
import type {
  AllTimePeakRow,
  HistoryPointRow,
  LifetimeRow,
  ParsedProfile,
  SeasonResultRow,
  SnapshotRow,
} from './types.ts';

type Rec = Record<string, unknown>;

export function asRecord(value: unknown): Rec | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Rec)
    : null;
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

/** Every response wraps its content in `data`; read `json.data ?? json`. */
export function unwrap(json: unknown): unknown {
  return asRecord(json)?.data ?? json;
}

function statOf(stats: Rec | null, key: string): Rec | null {
  return asRecord(stats?.[key]);
}

function statValue(stats: Rec | null, key: string): number | null {
  return asNumber(statOf(stats, key)?.value);
}

/** A signed integer string such as "-3" (three losses in a row), or null. */
function signedInteger(text: unknown): number | null {
  if (typeof text !== 'string') return null;
  const cleaned = text.replaceAll(',', '').trim();
  return /^[+-]?\d+$/.test(cleaned) ? Number(cleaned) : null;
}

function segmentsOf(profile: unknown): Rec[] {
  const segments = asRecord(unwrap(profile))?.segments;
  if (!Array.isArray(segments)) return [];
  return segments.map(asRecord).filter((s): s is Rec => s !== null);
}

function playlistRow(segment: Rec, fallbackSeason: number | null): SnapshotRow | null {
  const attributes = asRecord(segment.attributes);
  const playlistId = asNumber(attributes?.playlistId);
  if (playlistId === null) return null;
  const stats = asRecord(segment.stats);
  return {
    playlistId,
    season: asNumber(attributes?.season) ?? fallbackSeason,
    rating: statValue(stats, 'rating'),
    tierId: statValue(stats, 'tier'),
    divisionId: statValue(stats, 'division'),
    matchesPlayed: statValue(stats, 'matchesPlayed'),
    winStreak: signedInteger(statOf(stats, 'winStreak')?.displayValue),
    percentile: asNumber(statOf(stats, 'rating')?.percentile),
    seasonPeak: statValue(stats, 'peakRating'),
    toNextDivision: asNumber(asRecord(statOf(stats, 'division')?.metadata)?.deltaUp),
    toPreviousDivision: asNumber(asRecord(statOf(stats, 'division')?.metadata)?.deltaDown),
  };
}

function toSeasonResult(row: SnapshotRow): SeasonResultRow | null {
  if (row.season === null) return null;
  return {
    season: row.season,
    playlistId: row.playlistId,
    rating: row.rating,
    tierId: row.tierId,
    divisionId: row.divisionId,
    matchesPlayed: row.matchesPlayed,
    seasonPeak: row.seasonPeak,
  };
}

function lifetimeRow(segment: Rec): LifetimeRow {
  const stats = asRecord(segment.stats);
  return {
    wins: statValue(stats, 'wins'),
    goals: statValue(stats, 'goals'),
    mvps: statValue(stats, 'mVPs'),
    saves: statValue(stats, 'saves'),
    assists: statValue(stats, 'assists'),
    shots: statValue(stats, 'shots'),
    score: statValue(stats, 'score'),
    rewardLevel: statValue(stats, 'seasonRewardLevel'),
    rewardWins: statValue(stats, 'seasonRewardWins'),
  };
}

function peakRow(segment: Rec): AllTimePeakRow | null {
  const attributes = asRecord(segment.attributes);
  const playlistId = asNumber(attributes?.playlistId);
  if (playlistId === null) return null;
  const peak = statOf(asRecord(segment.stats), 'peakRating');
  const metadata = asRecord(peak?.metadata);
  const tier = asString(metadata?.name);
  const division = asString(metadata?.division);
  const tierId = tier === null ? -1 : TIER_NAMES.indexOf(tier);
  const divisionId = division === null ? -1 : DIVISION_NAMES.indexOf(division);
  return {
    playlistId,
    rating: asNumber(peak?.value),
    tierId: tierId >= 0 ? tierId : null,
    divisionId: divisionId >= 0 ? divisionId : null,
    season: asNumber(attributes?.season),
  };
}

export function parseProfile(json: unknown): ParsedProfile {
  const data = asRecord(unwrap(json));
  const platformInfo = asRecord(data?.platformInfo);
  const metadata = asRecord(data?.metadata);
  const currentSeason = asNumber(metadata?.currentSeason);

  const snapshots: SnapshotRow[] = [];
  const allTimePeaks: AllTimePeakRow[] = [];
  let lifetime: LifetimeRow | null = null;

  for (const segment of segmentsOf(json)) {
    if (segment.type === 'playlist') {
      const row = playlistRow(segment, currentSeason);
      if (row) snapshots.push(row);
    } else if (segment.type === 'overview') {
      lifetime ??= lifetimeRow(segment);
    } else if (segment.type === 'peak-rating') {
      const row = peakRow(segment);
      if (row) allTimePeaks.push(row);
    }
  }

  return {
    handle: asString(platformInfo?.platformUserHandle),
    playerId: asNumber(metadata?.playerId),
    currentSeason,
    snapshots,
    lifetime,
    allTimePeaks,
    seasonResults: snapshots.map(toSeasonResult).filter((r): r is SeasonResultRow => r !== null),
  };
}

export function parseHistory(json: unknown): HistoryPointRow[] {
  const data = asRecord(unwrap(json));
  if (!data) return [];
  const points: HistoryPointRow[] = [];
  for (const [key, entries] of Object.entries(data)) {
    const playlistId = /^\d+$/.test(key) ? Number(key) : null;
    if (playlistId === null || !Array.isArray(entries)) continue;
    for (const entry of entries) {
      const item = asRecord(entry);
      const rating = asNumber(item?.rating);
      const collectDate = asString(item?.collectDate);
      const date = collectDate?.slice(0, 10) ?? '';
      if (rating === null || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
      points.push({
        playlistId,
        date,
        rating,
        tierId: asNumber(item?.tierId),
        divisionId: asNumber(item?.divisionId),
      });
    }
  }
  return points;
}

/** `season` is used for a segment that carries no season of its own. */
export function parseSeasonSegments(json: unknown, season?: number): SeasonResultRow[] {
  const data = unwrap(json);
  if (!Array.isArray(data)) return [];
  const rows: SeasonResultRow[] = [];
  for (const entry of data) {
    const segment = asRecord(entry);
    if (!segment) continue;
    const row = playlistRow(segment, season ?? null);
    const result = row ? toSeasonResult(row) : null;
    if (result) rows.push(result);
  }
  return rows;
}
