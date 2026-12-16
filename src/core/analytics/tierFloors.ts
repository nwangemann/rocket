import type { DailyPoint, TierFloor } from './types.ts';

/** The lowest rating seen in each tier present, ascending by tier. Points with no tier are skipped. */
export function tierFloors(points: readonly Pick<DailyPoint, 'rating' | 'tierId'>[]): TierFloor[] {
  const floors = new Map<number, number>();
  for (const { tierId, rating } of points) {
    if (tierId === null) continue;
    const known = floors.get(tierId);
    if (known === undefined || rating < known) floors.set(tierId, rating);
  }
  return [...floors]
    .map(([tierId, rating]) => ({ tierId, rating }))
    .toSorted((a, b) => a.tierId - b.tierId);
}
