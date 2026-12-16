// What a rank badge shows, as plain data: the tier family, the chevrons and the pips.

import { rankText } from './tilesLogic.ts';

export type TierFamily =
  | 'unranked'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'champion'
  | 'grand-champion'
  | 'supersonic';

export const SUPERSONIC_TIER = 22;

const FAMILIES: readonly TierFamily[] = [
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
  'champion',
  'grand-champion',
];

export type BadgeShape = {
  family: TierFamily;
  /** 1 to 3 for I to III; 0 for the unranked and Supersonic Legend tiers. */
  chevrons: number;
  /** Supersonic Legend wears a star in place of chevrons. */
  star: boolean;
  /** Pips lit under the shield, 0 to 4; the unranked and Supersonic tiers have none. */
  pipsLit: number;
  /** Whether the row of four pips is drawn at all. */
  pips: boolean;
};

/** Tier ids: 0 unranked, 1 to 21 are seven families of three, 22 is Supersonic Legend. */
export function badgeShape(tierId: number, divisionId: number | null): BadgeShape {
  if (tierId <= 0 || tierId > SUPERSONIC_TIER)
    return { family: 'unranked', chevrons: 0, star: false, pipsLit: 0, pips: false };
  if (tierId === SUPERSONIC_TIER)
    return { family: 'supersonic', chevrons: 0, star: true, pipsLit: 0, pips: false };
  const family = FAMILIES[Math.floor((tierId - 1) / 3)] ?? 'unranked';
  const lit = divisionId === null ? 0 : Math.min(4, Math.max(0, divisionId + 1));
  return { family, chevrons: ((tierId - 1) % 3) + 1, star: false, pipsLit: lit, pips: true };
}

/** The text alternative: `Diamond III, Division II`; Supersonic Legend has no division. */
export function badgeLabel(tierId: number, divisionId: number | null): string {
  if (tierId === SUPERSONIC_TIER) return 'Supersonic Legend';
  return rankText(tierId, divisionId);
}
