// Seeded demo data for `DemoPlayer`. Pure: the same seed gives the same rows.
// The ratings follow a synthetic ladder defined here, not Tracker's real one.

import { addDays } from '../analytics/dates.ts';
import type {
  AllTimePeakRow,
  DistributionRow,
  HistoryPointRow,
  LifetimeRow,
  MatchResultRow,
  SeasonResultRow,
  SnapshotRow,
} from '../tracker/types.ts';

export const DEMO_PLAYER = 'DemoPlayer';
/** The last day of the generated history. */
export const DEMO_END_DATE = '2026-12-15';
export const DEMO_DAYS = 400;
export const DEMO_PLAYLISTS = [10, 11, 13, 0] as const;
/** The season of the last day. Seasons before it each last `SEASON_DAYS` days, counted back from the end. */
export const DEMO_CURRENT_SEASON = 39;
/** Days before the end that have a sync of their own; older days have Tracker history only. */
const SYNC_DAYS = 135;
const SEASON_DAYS = 90;
/** Days before the end whose matches all have a result, as Tracker's sessions reach back. The
 * last active day before them keeps only its last match per playlist, so one day is partly known. */
const MATCH_DAYS = 10;
/** How far the trend line the walk is pulled towards rises over the whole series. */
const TREND_RISE = 280;
const ACTIVE_SHARE = 0.6;
const FIRST_PAST_SEASON = 27;
const RANKED = [10, 11, 13] as const;
/** The last syncs that carry a distribution per ranked playlist, as collector version 2 syncs. */
const DISTRIBUTION_SYNCS = 30;
/** The demo population of each ranked playlist at the first of those syncs, and the ladder index
 * (tier × 4 + division) its curve peaks at, with the curve's spread in divisions. */
const POPULATION: Record<number, { players: number; peak: number; spread: number }> = {
  10: { players: 310_000, peak: 30, spread: 13 },
  11: { players: 920_000, peak: 36, spread: 15 },
  13: { players: 540_000, peak: 38, spread: 14 },
};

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
  matchResults: DemoMatch[];
  distributions: DemoDistribution[];
};

export type DemoDistribution = DistributionRow & { playlistId: number; syncId: number };

export type DemoMatch = MatchResultRow & { season: number; syncId: number };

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
  const firstSyncDate = addDays(DEMO_END_DATE, -(SYNC_DAYS - 1));
  // Seasons are about 90 days long, counted back from the end; the first one is cut short.
  const seasonOf = (day: number) =>
    DEMO_CURRENT_SEASON - Math.floor((DEMO_DAYS - 1 - day) / SEASON_DAYS);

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
    matchResults: [],
    distributions: [],
  };

  for (let day = 0; day < DEMO_DAYS; day += 1) {
    const date = addDays(firstDate, day);
    const season = seasonOf(day);
    if (day > 0 && season !== seasonOf(day - 1))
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
    const dayMatches: Omit<DemoMatch, 'syncId'>[] = [];
    for (const id of DEMO_PLAYLISTS) {
      if (next() >= ACTIVE_SHARE) continue;
      active.push(id);
      const s = state.get(id);
      if (!s) continue;
      const matches = int(1, 6);
      for (let m = 0; m < matches; m += 1) {
        // A pull towards a slowly rising trend keeps each season's end near the one before it.
        const trend = (START_RATING[id] ?? 600) + (TREND_RISE * day) / (DEMO_DAYS - 1);
        const win = next() < Math.min(0.65, Math.max(0.35, 0.5 + (trend - s.rating) / 500));
        const step = int(3, 9);
        s.rating = Math.min(MAX_RATING, Math.max(MIN_RATING, s.rating + (win ? step : -step)));
        s.streak = win ? Math.max(1, s.streak + 1) : Math.min(-1, s.streak - 1);
        s.seasonMatches += 1;
        if (!s.peak || s.rating > s.peak.rating) s.peak = { rating: s.rating, season };
        dayMatches.push({
          playlistId: id,
          season,
          seasonCount: s.seasonMatches,
          result: win ? 'win' : 'loss',
          ratingAfter: s.rating,
          playedAt: `${date}T17:${String(10 + m * 5).padStart(2, '0')}:00.000Z`,
        });
        totals.wins += win ? 1 : 0;
        totals.goals += int(0, 3);
        totals.assists += int(0, 2);
        totals.saves += int(0, 3);
        totals.shots += int(1, 6);
        totals.mvps += win && next() < 0.35 ? 1 : 0;
        totals.score += int(150, 650);
      }
      // The season peak follows the daily series, which keeps only the last rating of a day.
      s.seasonPeak = Math.max(s.seasonPeak, s.rating);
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
    for (const match of dayMatches) data.matchResults.push({ ...match, syncId: id });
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

  // Past seasons: those inside the daily series come from the walk (final rating is the series
  // value at the season's end, peak its maximum in the season). Earlier ones climb gradually
  // towards where the series starts, so the results lead into it. The current season's row is
  // the latest snapshot.
  const previous = DEMO_CURRENT_SEASON - 1;
  const lastBeforeWalk = seasonOf(0) - 1;
  for (let season = FIRST_PAST_SEASON; season <= previous; season += 1) {
    for (const playlistId of RANKED) {
      const walked = seasonEnd.get(playlistId * 1000 + season);
      const base =
        data.historyPoints.find((p) => p.playlistId === playlistId)?.rating ??
        START_RATING[playlistId] ??
        600;
      const rating =
        walked?.rating ??
        Math.min(
          MAX_RATING,
          Math.max(
            MIN_RATING,
            base - (lastBeforeWalk - season) * 14 + (season === lastBeforeWalk ? 0 : int(-6, 6)),
          ),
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

  data.matchResults = recentMatches(data.matchResults);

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
  data.distributions = demoDistributions(seed, data.syncs.slice(-DISTRIBUTION_SYNCS));
  for (const sync of data.syncs.slice(-DISTRIBUTION_SYNCS)) sync.collectorVersion = 2;
  return data;
}

/**
 * A distribution per ranked playlist for each of `syncs`: a bell curve over the synthetic
 * ladder's tiers 1 to 22, four divisions each, that fills up a little with each sync. Drawn from
 * its own generator, so the rest of the demo does not change with it.
 */
function demoDistributions(seed: number, syncs: readonly DemoSync[]): DemoDistribution[] {
  const next = random(seed ^ 0x5eed);
  const rows: DemoDistribution[] = [];
  syncs.forEach((sync, i) => {
    for (const playlistId of RANKED) {
      const population = POPULATION[playlistId];
      if (!population) continue;
      const { players, peak, spread } = population;
      const total = players * (1 + 0.004 * i);
      const weights: number[] = [];
      for (let index = 4; index < 23 * 4; index += 1)
        weights.push(Math.exp(-((index - peak) ** 2) / (2 * spread ** 2)));
      const sum = weights.reduce((a, b) => a + b, 0);
      weights.forEach((weight, w) => {
        const index = w + 4;
        const noise = 1 + (next() - 0.5) * 0.02;
        rows.push({
          playlistId,
          syncId: sync.id,
          tierId: Math.floor(index / 4),
          division: index % 4,
          players: Math.max(1, Math.round(((total * weight) / sum) * noise)),
        });
      });
    }
  });
  return rows;
}

/** The matches the sessions would still reach: see `MATCH_DAYS`. */
function recentMatches(matches: DemoMatch[]): DemoMatch[] {
  const cutoff = addDays(DEMO_END_DATE, -(MATCH_DAYS - 1));
  const dayOf = (m: DemoMatch) => m.playedAt?.slice(0, 10) ?? '';
  const partDay = matches.findLast((m) => dayOf(m) < cutoff);
  const lastOfDay = (m: DemoMatch, i: number) =>
    partDay !== undefined &&
    dayOf(m) === dayOf(partDay) &&
    !matches
      .slice(i + 1)
      .some((later) => later.playlistId === m.playlistId && dayOf(later) === dayOf(m));
  return matches.filter((m, i) => dayOf(m) >= cutoff || lastOfDay(m, i));
}
