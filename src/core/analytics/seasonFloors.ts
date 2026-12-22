import { DIVISION_NAMES } from '../tracker/constants.ts';
import { ladderFloors } from '../tracker/ladder.ts';
import type { DailyPoint, SeasonFloors, SeasonStart, Standing, TierFloor } from './types.ts';

type Ranked = Pick<DailyPoint, 'date' | 'rating' | 'tierId'>;

const TOP_DIVISION = DIVISION_NAMES.length - 1;

/**
 * The floors of one season. A tier seen in it starts at its lowest rating there, raised above
 * every rating held in a lower tier that season: the line to cross to go up. A tier not seen
 * keeps the floor of the season before, raised the same way, while it still fits between the
 * floors on either side.
 */
function floorsOf(points: readonly Ranked[], before: readonly TierFloor[]): TierFloor[] {
  const lowest = new Map<number, number>();
  for (const { tierId, rating } of points) {
    if (tierId === null) continue;
    const known = lowest.get(tierId);
    if (known === undefined || rating < known) lowest.set(tierId, rating);
  }
  const aboveLower = (tierId: number, rating: number) => {
    let floor = rating;
    for (const point of points)
      if (point.tierId !== null && point.tierId < tierId && point.rating >= floor)
        floor = point.rating + 1;
    return floor;
  };

  const own = [...lowest]
    .map(([tierId, rating]) => ({ tierId, rating: aboveLower(tierId, rating) }))
    .toSorted((a, b) => a.tierId - b.tierId);
  const kept = before
    .filter((floor) => !lowest.has(floor.tierId))
    .map(({ tierId, rating }) => ({ tierId, rating: aboveLower(tierId, rating), kept: true }));

  const out: TierFloor[] = [];
  for (const floor of [...own, ...kept].toSorted((a, b) => a.tierId - b.tierId)) {
    const below = out.at(-1)?.rating ?? -Infinity;
    if ('kept' in floor) {
      const above = own.find((o) => o.tierId > floor.tierId)?.rating ?? Infinity;
      if (floor.rating > below && floor.rating < above)
        out.push({ tierId: floor.tierId, rating: floor.rating });
    } else out.push({ tierId: floor.tierId, rating: Math.max(floor.rating, below + 1) });
  }
  return out;
}

/** `floors` with these set, less the floors that no longer fit round them. */
function corrected(floors: readonly TierFloor[], set: readonly TierFloor[]): TierFloor[] {
  const fits = (floor: TierFloor) =>
    set.every((s) =>
      floor.tierId < s.tierId
        ? floor.rating < s.rating
        : floor.tierId > s.tierId && floor.rating > s.rating,
    );
  return [...floors.filter(fits), ...set].toSorted((a, b) => a.tierId - b.tierId);
}

/**
 * The latest standing set against the last season's floors, from the points to the divisions
 * on either side of it:
 * - with both, the division's width is known, and with four divisions of that width so are the
 *   floors of this tier and the next;
 * - the next tier begins no lower than the next division, and exactly there from the top one;
 * - this tier begins no higher than this division, and exactly there from the first one.
 */
function withStanding(floors: readonly TierFloor[], standing: Standing): TierFloor[] {
  const { rating, tierId, divisionId } = standing;
  const up = standing.toNextDivision !== null && standing.toNextDivision > 0;
  const down = standing.toPreviousDivision !== null && standing.toPreviousDivision >= 0;
  const above = rating + (standing.toNextDivision ?? 0);
  const below = rating - (standing.toPreviousDivision ?? 0);
  const known = (id: number) => floors.find((floor) => floor.tierId === id)?.rating;
  const set: TierFloor[] = [];

  if (up && down && divisionId !== null) {
    const width = above - below;
    set.push({ tierId, rating: below - divisionId * width });
    set.push({ tierId: tierId + 1, rating: above + (TOP_DIVISION - divisionId) * width });
    return corrected(floors, set);
  }
  if (down) {
    const here = known(tierId);
    if (divisionId === 0 || here === undefined || here > below) set.push({ tierId, rating: below });
  }
  if (up) {
    const next = known(tierId + 1);
    if (divisionId === TOP_DIVISION || (next !== undefined && next < above))
      set.push({ tierId: tierId + 1, rating: above });
  }
  return corrected(floors, set);
}

/**
 * The estimated tier floors of each season with points, oldest first: rank thresholds are set
 * again each season, so a floor is never read from another season's ratings while its own
 * season has any. Points before the first known season start form a season of their own.
 */
export function seasonFloors(
  points: readonly Ranked[],
  starts: readonly SeasonStart[],
  standing: Standing | null = null,
): SeasonFloors[] {
  const out: SeasonFloors[] = [];
  let floors: TierFloor[] = [];
  const cuts = [null, ...starts];
  cuts.forEach((cut, i) => {
    const from = cut?.date ?? '';
    const until = cuts[i + 1]?.date;
    const inSeason = points.filter(
      (point) => point.date >= from && (until === undefined || point.date < until),
    );
    const first = inSeason[0];
    if (!first) return;
    floors = floorsOf(inSeason, floors);
    out.push({ season: cut?.season ?? null, from: cut?.date ?? first.date, floors });
  });
  const last = out.at(-1);
  if (last && standing) last.floors = withStanding(last.floors, standing);
  return out;
}

/**
 * The tier floors of a playlist. Where the playlist has a published ladder they are its
 * cutoffs, the same over the whole history; otherwise they are estimated from the ratings,
 * season by season, and `estimated` says so.
 */
export function playlistFloors(
  playlistId: number | null,
  points: readonly Ranked[],
  starts: readonly SeasonStart[],
  standing: Standing | null = null,
): { seasons: SeasonFloors[]; estimated: boolean } {
  const floors = playlistId === null ? null : ladderFloors(playlistId);
  if (!floors) return { seasons: seasonFloors(points, starts, standing), estimated: true };
  return { seasons: [{ season: null, from: points[0]?.date ?? '', floors }], estimated: false };
}

/** The floors of the latest season with points; none without points. */
export function currentFloors(seasons: readonly SeasonFloors[]): readonly TierFloor[] {
  return seasons.at(-1)?.floors ?? [];
}
