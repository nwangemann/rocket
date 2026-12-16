import type { TierFloor } from './types.ts';

/**
 * How far a rating sits between its tier's estimated floor and the next tier's, from 0 to 1.
 * Null when either floor is unknown. A rating outside the two floors is held to 0 or 1.
 */
export function tierProgress(
  rating: number,
  tierId: number,
  floors: readonly TierFloor[],
): number | null {
  const low = floors.find((floor) => floor.tierId === tierId)?.rating;
  const high = floors.find((floor) => floor.tierId === tierId + 1)?.rating;
  if (low === undefined || high === undefined || high <= low) return null;
  return Math.min(1, Math.max(0, (rating - low) / (high - low)));
}
