// Weekly quests: up to three goals for an ISO week, set from what the player had done before the
// week began and judged from what the week holds. Pure functions of the history, so any week can
// be worked out again and nothing about a quest is stored.

import type { LifetimeDay } from '../api/types.ts';
import { addDays, daysBetween, isoWeekStart } from './dates.ts';
import { matchesOver } from './perMatch.ts';
import type { DailyPoint } from './types.ts';

/** Days before the week that set the wins target and the rate to beat. */
export const WINS_DAYS = 28;
export const RATE_DAYS = 30;
/** The wins target is a multiple of this, and at least this. */
export const WINS_STEP = 5;
export const TOP_TIER = 22;

/** The rate a week can ask to beat, in turn: shooting % (goals over shots), then per match. */
export const QUEST_RATES = ['shooting', 'goals', 'saves', 'assists'] as const;
export type QuestRate = (typeof QUEST_RATES)[number];

export type QuestSeries = {
  playlistId: number;
  points: readonly Pick<DailyPoint, 'date' | 'tierId' | 'divisionId'>[];
  /** Wins by the date of the later sync point. */
  results: readonly { date: string; wins: number }[];
};

export type RankQuest = {
  kind: 'rank';
  playlistId: number;
  /** The tier to reach: one above the tier the week began in. */
  tierId: number;
  /** The rank at the latest point up to the week's end. */
  current: { tierId: number; divisionId: number | null };
  done: boolean;
};

export type WinsQuest = {
  kind: 'wins';
  playlistId: number;
  target: number;
  /** Wins in the week so far. */
  value: number;
  done: boolean;
};

export type RateQuest = {
  kind: 'rate';
  stat: QuestRate;
  /** The rate over the `RATE_DAYS` days before the week: a share for shooting, else per match. */
  baseline: number;
  /** The week's rate so far; null before a sync in the week, or without its matches. */
  value: number | null;
  done: boolean;
};

export type Quest = RankQuest | WinsQuest | RateQuest;

export type WeeklyQuests = {
  /** The Monday and the Sunday of the week. */
  from: string;
  to: string;
  quests: Quest[];
};

const ranked = (tierId: number | null): tierId is number => tierId !== null && tierId > 0;

/**
 * Reach the next tier in the playlist that began the week nearest to it: the highest division,
 * then the playlist listed first. Nothing without a ranked point below the top tier before the week.
 */
export function rankQuest(
  series: readonly QuestSeries[],
  from: string,
  to: string,
): RankQuest | null {
  let best: { series: QuestSeries; tierId: number; division: number } | null = null;
  for (const s of series) {
    const base = s.points.findLast((p) => p.date < from && ranked(p.tierId));
    if (!base || !ranked(base.tierId) || base.tierId >= TOP_TIER) continue;
    const division = base.divisionId ?? -1;
    if (!best || division > best.division) best = { series: s, tierId: base.tierId, division };
  }
  if (!best) return null;
  const tierId = best.tierId + 1;
  const upTo = best.series.points.filter((p) => p.date <= to && ranked(p.tierId));
  const latest = upTo.at(-1);
  return {
    kind: 'rank',
    playlistId: best.series.playlistId,
    tierId,
    current: { tierId: latest?.tierId ?? best.tierId, divisionId: latest?.divisionId ?? null },
    done: upTo.some((p) => p.date >= from && (p.tierId ?? 0) >= tierId),
  };
}

const winsIn = (s: QuestSeries, from: string, to: string) =>
  s.results.reduce((sum, r) => (r.date >= from && r.date <= to ? sum + r.wins : sum), 0);

/**
 * Win a week's worth in the playlist with the most wins over the `WINS_DAYS` days before: the
 * weekly average rounded up to a multiple of `WINS_STEP`. A playlist other than `avoid` is taken
 * when one has wins. Nothing when no playlist won in those days.
 */
export function winsQuest(
  series: readonly QuestSeries[],
  from: string,
  to: string,
  avoid: number | null = null,
): WinsQuest | null {
  const before = series
    .map((s) => ({ s, wins: winsIn(s, addDays(from, -WINS_DAYS), addDays(from, -1)) }))
    .filter((c) => c.wins > 0)
    .toSorted((a, b) => b.wins - a.wins);
  const pick = before.find((c) => c.s.playlistId !== avoid) ?? before[0];
  if (!pick) return null;
  const weekly = pick.wins / (WINS_DAYS / 7);
  const target = Math.max(WINS_STEP, Math.ceil(weekly / WINS_STEP) * WINS_STEP);
  const value = winsIn(pick.s, from, to);
  return { kind: 'wins', playlistId: pick.s.playlistId, target, value, done: value >= target };
}

/** A rate between two lifetime rows: goals over shots, or a count over the matches in between. */
export function questRate(
  rows: readonly LifetimeDay[],
  fromRow: number,
  toRow: number,
  stat: QuestRate,
): number | null {
  const then = rows[fromRow];
  const now = rows[toRow];
  if (!then || !now || toRow <= fromRow) return null;
  const count = stat === 'shooting' ? 'goals' : stat;
  if (then[count] === null || now[count] === null) return null;
  const gained = now[count] - then[count];
  const over =
    stat === 'shooting'
      ? then.shots === null || now.shots === null
        ? null
        : now.shots - then.shots
      : matchesOver(rows, fromRow, toRow);
  return over === null || over <= 0 || gained < 0 ? null : gained / over;
}

/**
 * Beat the rate of the `RATE_DAYS` days before the week. The stat turns with the week; one whose
 * earlier rate is unknown or zero is passed over. Nothing without two syncs before the week.
 */
export function rateQuest(
  rows: readonly LifetimeDay[],
  from: string,
  to: string,
): RateQuest | null {
  const base = rows.findLastIndex((row) => row.localDate < from);
  if (base < 1) return null;
  const start = Math.max(
    0,
    rows.findLastIndex((row) => row.localDate <= addDays(from, -RATE_DAYS)),
  );
  const end = rows.findLastIndex((row) => row.localDate <= to);
  // Weeks since Monday 5 January 1970; a date before it would count from the other end.
  const turn = Math.abs(Math.floor(daysBetween('1970-01-05', from) / 7));
  for (let i = 0; i < QUEST_RATES.length; i += 1) {
    const stat = QUEST_RATES[(turn + i) % QUEST_RATES.length];
    if (!stat) continue;
    const baseline = questRate(rows, start, base, stat);
    if (baseline === null || baseline <= 0) continue;
    const value = questRate(rows, base, end, stat);
    return { kind: 'rate', stat, baseline, value, done: value !== null && value > baseline };
  }
  return null;
}

/** The quests of the ISO week that holds `asOf`, judged on what is known up to its Sunday. */
export function weeklyQuests(
  series: readonly QuestSeries[],
  lifetime: readonly LifetimeDay[],
  asOf: string,
): WeeklyQuests {
  const from = isoWeekStart(asOf);
  const to = addDays(from, 6);
  const rank = rankQuest(series, from, to);
  const wins = winsQuest(series, from, to, rank?.playlistId ?? null);
  const rate = rateQuest(lifetime, from, to);
  return { from, to, quests: [rank, wins, rate].filter((q): q is Quest => q !== null) };
}
