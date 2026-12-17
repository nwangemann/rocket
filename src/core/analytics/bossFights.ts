// Boss fights: each tier above the one a history starts in is a boss. It falls on the first day
// a point sits in that tier or above; before that, every visit to the top division of the tier
// below that ended in dropping back is a failed attempt. Pure, over a playlist's daily series.

import type { DailyPoint } from './types.ts';

/** The division a player attempts the next tier from: Division IV. */
export const GATE_DIVISION = 3;
export const TOP_TIER = 22;

export type Boss = {
  /** The tier to reach. */
  tierId: number;
  /** Visits to the gate that ended in dropping back, before the boss fell. */
  attempts: number;
  /** The last day at the gate of the latest failed attempt. */
  lastAttempt: string | null;
  /** The first day in the tier or above; null while the boss stands. */
  fellOn: string | null;
  /** At the gate at the latest point, with the boss still standing. */
  atGate: boolean;
};

type Point = Pick<DailyPoint, 'date' | 'tierId' | 'divisionId'>;

function fight(ranked: readonly Point[], tierId: number): Boss {
  let attempts = 0;
  let lastAttempt: string | null = null;
  let gateDay: string | null = null;
  for (const point of ranked) {
    const tier = point.tierId ?? 0;
    if (tier >= tierId) return { tierId, attempts, lastAttempt, fellOn: point.date, atGate: false };
    const atGate = tier === tierId - 1 && point.divisionId === GATE_DIVISION;
    if (gateDay !== null && !atGate) {
      attempts += 1;
      lastAttempt = gateDay;
    }
    gateDay = atGate ? point.date : null;
  }
  return { tierId, attempts, lastAttempt, fellOn: null, atGate: gateDay !== null };
}

/**
 * One boss per tier from the one above the first ranked point's tier up to the one above the
 * highest reached, lowest first. The last one stands unless the top tier has been reached.
 * Points without a rank are skipped; nothing without a ranked point.
 */
export function bossFights(points: readonly Point[]): Boss[] {
  const ranked = points.filter((point) => point.tierId !== null && point.tierId > 0);
  const first = ranked[0]?.tierId;
  if (first === undefined || first === null) return [];
  const highest = Math.max(...ranked.map((point) => point.tierId ?? 0));
  const bosses: Boss[] = [];
  for (let tierId = first + 1; tierId <= Math.min(TOP_TIER, highest + 1); tierId += 1)
    bosses.push(fight(ranked, tierId));
  return bosses;
}
