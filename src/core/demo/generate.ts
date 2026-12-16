// Seeded demo data for `DemoPlayer` (design section 11). Pure: the same seed gives the same rows.
// The ratings follow a synthetic ladder defined here, not Tracker's real one.

import { addDays } from '../analytics/dates.ts';
import type {
  AllTimePeakRow,
  HistoryPointRow,
  LifetimeRow,
  SeasonResultRow,
  SnapshotRow,
} from '../tracker/types.ts';

export const DEMO_PLAYER = 'DemoPlayer';
/** The last day of the generated history. */
export const DEMO_END_DATE = '2026-12-15';
export const DEMO_DAYS = 400;
export const DEMO_PLAYLISTS = [10, 11, 13, 0] as const;
/** Season of the last syncs; the one before it ends `SEASON_CHANGE_DAYS_BEFORE_END` days before the end. */
export const DEMO_CURRENT_SEASON = 39;
/** Days before the end that have a sync of their own; older days have Tracker history only. */
const SYNC_DAYS = 90;
const SEASON_CHANGE_DAYS_BEFORE_END = 50;
const ACTIVE_SHARE = 0.6;
const FIRST_PAST_SEASON = 27;
const RANKED = [10, 11, 13] as const;

const MIN_RATING = 120;
const MAX_RATING = 1450;
const START_RATING: Record<number, number> = { 10: 600, 11: 700, 13: 800, 0: 500 };

/** Tier and division on the synthetic ladder: tier t starts at 100 + 60 t, four divisions each. */
export function ladder(rating: number): { tierId: number; divisionId: number } {
  if (rating < 160) return { tierId: 0, divisionId: 0 };
  const tierId = Math.min(22, Math.floor((rating - 100) / 60));
  const divisionId = Math.min(3, Math.floor(((rating - 100 - 60 * tierId) / 60) * 4));
  return { tierId, divisionId };
}

export type DemoSync = {
  id: number;
  receivedAt: string;
  collectedAt: string;
  localDate: string;
  collectorVersion: number;
  via: 'demo';
  rawDir: null;
  season: number;
};

export type DemoData = {
  player: typeof DEMO_PLAYER;
  syncs: DemoSync[];
  snapshots: (SnapshotRow & { syncId: number })[];
  lifetimes: (LifetimeRow & { syncId: number })[];
  historyPoints: HistoryPointRow[];
  seasonResults: SeasonResultRow[];
  allTimePeaks: AllTimePeakRow[];
};

/** mulberry32: a small seeded generator returning numbers in [0, 1). */
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type PlaylistState = {
  rating: number;
  seasonMatches: number;
  seasonPeak: number;
  streak: number;
  peak: { rating: number; season: number } | null;
};

export function generateDemo(seed: number): DemoData {
  const next = random(seed);
  const int = (low: number, high: number) => low + Math.floor(next() * (high - low + 1));

  const firstDate = addDays(DEMO_END_DATE, -(DEMO_DAYS - 1));
  const seasonChange = addDays(DEMO_END_DATE, -SEASON_CHANGE_DAYS_BEFORE_END);
  const firstSyncDate = addDays(DEMO_END_DATE, -(SYNC_DAYS - 1));
  const seasonOf = (date: string) =>
    date < seasonChange ? DEMO_CURRENT_SEASON - 1 : DEMO_CURRENT_SEASON;

  const state = new Map<number, PlaylistState>(
    DEMO_PLAYLISTS.map((id) => [
      id,
      {
        rating: START_RATING[id] ?? 600,
        seasonMatches: 0,
        seasonPeak: 0,
        streak: 0,
        peak: null,
      },
    ]),
  );
  const totals = {
    wins: 1210,
    goals: 3480,
    mvps: 410,
    saves: 2290,
    assists: 1650,
    shots: 9120,
    score: 1_480_000,
  };
  const seasonEnd = new Map<number, { rating: number; matches: number; peak: number }>();

  const data: DemoData = {
    player: DEMO_PLAYER,
    syncs: [],
    snapshots: [],
    lifetimes: [],
    historyPoints: [],
    seasonResults: [],
    allTimePeaks: [],
  };

  for (let day = 0; day < DEMO_DAYS; day += 1) {
    const date = addDays(firstDate, day);
    const season = seasonOf(date);
    if (day > 0 && season !== seasonOf(addDays(date, -1)))
      for (const [id, s] of state) {
        seasonEnd.set(id * 1000 + (season - 1), {
          rating: s.rating,
          matches: s.seasonMatches,
          peak: s.seasonPeak,
        });
        s.seasonMatches = 0;
        s.seasonPeak = 0;
      }

    const active: number[] = [];
    for (const id of DEMO_PLAYLISTS) {
      if (next() >= ACTIVE_SHARE) continue;
      active.push(id);
      const s = state.get(id);
      if (!s) continue;
      const matches = int(1, 6);
      for (let m = 0; m < matches; m += 1) {
        const win = next() < 0.53;
        const step = int(3, 9);
        s.rating = Math.min(MAX_RATING, Math.max(MIN_RATING, s.rating + (win ? step : -step)));
        s.streak = win ? Math.max(1, s.streak + 1) : Math.min(-1, s.streak - 1);
        s.seasonMatches += 1;
        s.seasonPeak = Math.max(s.seasonPeak, s.rating);
        if (!s.peak || s.rating > s.peak.rating) s.peak = { rating: s.rating, season };
        totals.wins += win ? 1 : 0;
        totals.goals += int(0, 3);
        totals.assists += int(0, 2);
        totals.saves += int(0, 3);
        totals.shots += int(1, 6);
        totals.mvps += win && next() < 0.35 ? 1 : 0;
        totals.score += int(150, 650);
      }
      const { tierId, divisionId } = ladder(s.rating);
      data.historyPoints.push({ playlistId: id, date, rating: s.rating, tierId, divisionId });
    }

    if (active.length === 0 || date < firstSyncDate) continue;
    const id = data.syncs.length + 1;
    const receivedAt = `${date}T18:00:00.000Z`;
    data.syncs.push({
      id,
      receivedAt,
      collectedAt: receivedAt,
      localDate: date,
      collectorVersion: 1,
      via: 'demo',
      rawDir: null,
      season,
    });
    for (const playlistId of active) {
      const s = state.get(playlistId);
      if (!s) continue;
      const { tierId, divisionId } = ladder(s.rating);
      data.snapshots.push({
        syncId: id,
        playlistId,
        season,
        rating: s.rating,
        tierId,
        divisionId,
        matchesPlayed: s.seasonMatches,
        winStreak: s.streak,
        percentile: Math.round(Math.min(99.9, Math.max(0.1, (s.rating - 100) / 13.5)) * 10) / 10,
        seasonPeak: s.seasonPeak,
      });
    }
    data.lifetimes.push({
      syncId: id,
      ...totals,
      rewardLevel: Math.min(8, Math.floor(totals.wins / 500)),
      rewardWins: totals.wins % 500,
    });
  }

  // Past seasons: the last one before the current season comes from the walk. Earlier ones
  // climb gradually towards where the daily series starts, so the results lead into it. The
  // current season's row is the latest snapshot.
  const previous = DEMO_CURRENT_SEASON - 1;
  const lastBeforeWalk = previous - 1;
  for (let season = FIRST_PAST_SEASON; season <= previous; season += 1) {
    for (const playlistId of RANKED) {
      const walked = seasonEnd.get(playlistId * 1000 + season);
      const base = START_RATING[playlistId] ?? 600;
      const rating =
        walked?.rating ??
        Math.min(
          MAX_RATING,
          Math.max(MIN_RATING, base - (lastBeforeWalk - season) * 14 + int(-6, 6)),
        );
      const { tierId, divisionId } = ladder(rating);
      data.seasonResults.push({
        season,
        playlistId,
        rating,
        tierId,
        divisionId,
        matchesPlayed: walked?.matches ?? int(120, 520),
        seasonPeak: walked?.peak ?? rating + int(0, 25),
      });
    }
  }
  for (const playlistId of RANKED) {
    const latest = data.snapshots.findLast((snap) => snap.playlistId === playlistId);
    if (!latest || latest.rating === null) continue;
    data.seasonResults.push({
      season: DEMO_CURRENT_SEASON,
      playlistId,
      rating: latest.rating,
      tierId: latest.tierId,
      divisionId: latest.divisionId,
      matchesPlayed: latest.matchesPlayed,
      seasonPeak: latest.seasonPeak,
    });
  }

  for (const playlistId of RANKED) {
    const peak = state.get(playlistId)?.peak;
    if (!peak) continue;
    const { tierId, divisionId } = ladder(peak.rating);
    data.allTimePeaks.push({
      playlistId,
      rating: peak.rating,
      tierId,
      divisionId,
      season: peak.season,
    });
  }
  return data;
}
