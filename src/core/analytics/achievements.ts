// Achievements: marks a player earns once, each with the day it was first earned. Pure functions
// over a playlist's daily series and the lifetime counts, so the whole history is judged at once.

import { dailyChanges } from './dailyChanges.ts';
import { addDays } from './dates.ts';
import { drawdown } from './drawdown.ts';
import type { DailyPoint } from './types.ts';

/** A rise of this much between two points. */
export const BIG_DAY = 30;
/** This many points in a row that each rose. */
export const RISE_RUN = 5;
/** A gain of this much within `CENTURY_DAYS` days. */
export const CENTURY = 100;
export const CENTURY_DAYS = 30;
/** Back at the peak after falling this far below it. */
export const COMEBACK_DEPTH = 50;
/** Days with a point. */
export const REGULAR_DAYS = 100;

export type LifetimeStat = 'wins' | 'goals' | 'assists' | 'saves' | 'mvps';

/** The lifetime counts that earn a mark. */
export const LIFETIME_MARKS: readonly (readonly [LifetimeStat, number])[] = [
  ['wins', 1000],
  ['wins', 2500],
  ['goals', 5000],
  ['assists', 2500],
  ['saves', 5000],
  ['mvps', 500],
];

export type FeatId = 'big-day' | 'rise' | 'century' | 'comeback' | 'regular';

export type Achievement = {
  /** `tier-5` (a tier family), a feat's id, or `wins-1000`. */
  id: string;
  kind: 'tier' | 'feat' | 'lifetime';
  earned: boolean;
  /** The day it was first earned; null when not earned, or earned before the history began. */
  date: string | null;
  /** How far along, 0 to 1; null where a share makes no sense. Always 1 when earned. */
  progress: number | null;
  /** The tier family, 1 (Bronze) to 8 (Supersonic Legend), for a tier mark. */
  family?: number;
  /** The stat and count of a lifetime mark. */
  stat?: LifetimeStat;
  target?: number;
};

type Point = Pick<DailyPoint, 'date' | 'rating' | 'tierId'>;
type Counts = { localDate: string } & Record<LifetimeStat, number | null>;

/** Tier ids 1 to 21 are seven families of three; 22 (Supersonic Legend) is the eighth. */
export function tierFamily(tierId: number): number {
  return tierId <= 0 ? 0 : Math.min(8, Math.ceil(tierId / 3));
}

/**
 * One mark per tier family from the one the history starts in up to the highest: the first day
 * a point sat in that family or above. The family above the highest reached is added unearned,
 * as the next one to reach. Nothing without a ranked point.
 */
export function tierMarks(points: readonly Point[]): Achievement[] {
  const first = new Map<number, string>();
  let lowest = 9;
  let highest = 0;
  for (const point of points) {
    if (point.tierId === null || point.tierId <= 0) continue;
    const family = tierFamily(point.tierId);
    if (highest === 0) lowest = family;
    for (let f = lowest; f <= family; f += 1) if (!first.has(f)) first.set(f, point.date);
    highest = Math.max(highest, family);
  }
  if (highest === 0) return [];
  const marks: Achievement[] = [];
  for (let family = lowest; family <= highest; family += 1)
    marks.push({
      id: `tier-${family}`,
      kind: 'tier',
      earned: true,
      date: first.get(family) ?? null,
      progress: 1,
      family,
    });
  if (highest < 8)
    marks.push({
      id: `tier-${highest + 1}`,
      kind: 'tier',
      earned: false,
      date: null,
      progress: null,
      family: highest + 1,
    });
  return marks;
}

const feat = (id: FeatId, date: string | null, progress: number | null): Achievement => ({
  id,
  kind: 'feat',
  earned: date !== null,
  date,
  progress: date !== null ? 1 : progress,
});

const share = (value: number, target: number) => Math.min(1, Math.max(0, value / target));

/** The five feats of a series, earned or not, in a fixed order. */
export function featMarks(points: readonly Point[]): Achievement[] {
  const changes = dailyChanges(points);

  let bigDay: string | null = null;
  let best = 0;
  let rise: string | null = null;
  let run = 0;
  let longest = 0;
  for (const change of changes) {
    best = Math.max(best, change.change);
    if (bigDay === null && change.change >= BIG_DAY) bigDay = change.date;
    run = change.change > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (rise === null && run >= RISE_RUN) rise = change.date;
  }

  // The gain over the lowest point of the days before, within the window.
  let century: string | null = null;
  let gain = 0;
  for (let i = 0; i < points.length && century === null; i += 1) {
    const point = points[i];
    if (!point) continue;
    const from = addDays(point.date, -CENTURY_DAYS);
    for (let j = i - 1; j >= 0; j -= 1) {
      const earlier = points[j];
      if (!earlier || earlier.date < from) break;
      gain = Math.max(gain, point.rating - earlier.rating);
    }
    if (gain >= CENTURY) century = point.date;
  }

  let comeback: string | null = null;
  let depth = 0;
  for (const row of drawdown(points).points) {
    if (row.dd < 0) depth = Math.min(depth, row.dd);
    else {
      if (comeback === null && depth <= -COMEBACK_DEPTH) comeback = row.date;
      depth = 0;
    }
  }

  return [
    feat('big-day', bigDay, share(best, BIG_DAY)),
    feat('rise', rise, share(longest, RISE_RUN)),
    feat('century', century, share(gain, CENTURY)),
    // Progress towards a comeback is not a share of anything a player aims for.
    feat('comeback', comeback, null),
    feat('regular', points[REGULAR_DAYS - 1]?.date ?? null, share(points.length, REGULAR_DAYS)),
  ];
}

/**
 * The lifetime marks from the counts of each sync, oldest first. A count already past the mark
 * at the first sync is earned with no date.
 */
export function lifetimeMarks(rows: readonly Counts[]): Achievement[] {
  return LIFETIME_MARKS.map(([stat, target]) => {
    const known = rows.filter((row) => row[stat] !== null);
    const reached = known.findIndex((row) => (row[stat] ?? 0) >= target);
    const latest = known.at(-1)?.[stat] ?? 0;
    return {
      id: `${stat}-${target}`,
      kind: 'lifetime' as const,
      earned: reached >= 0,
      date: reached > 0 ? (known[reached]?.localDate ?? null) : null,
      progress: reached >= 0 ? 1 : share(latest, target),
      stat,
      target,
    };
  });
}

/** Every mark: tiers, feats, then lifetime counts. */
export function achievements(points: readonly Point[], lifetime: readonly Counts[]): Achievement[] {
  return [...tierMarks(points), ...featMarks(points), ...lifetimeMarks(lifetime)];
}
