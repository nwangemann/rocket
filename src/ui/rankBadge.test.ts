import { describe, expect, it } from 'vitest';
import { TIER_NAMES } from '../core/tracker/constants.ts';
import { badgeLabel, badgeShape } from './rankBadge.ts';

describe('badgeLabel', () => {
  it('names the tier and the division', () => {
    expect(badgeLabel(15, 1)).toBe('Diamond III, Division II');
    expect(badgeLabel(1, 0)).toBe('Bronze I, Division I');
    expect(badgeLabel(21, 3)).toBe('Grand Champion III, Division IV');
  });

  it('leaves the division off the unranked and Supersonic Legend tiers', () => {
    expect(badgeLabel(0, 2)).toBe('Unranked');
    expect(badgeLabel(22, 2)).toBe('Supersonic Legend');
    expect(badgeLabel(22, null)).toBe('Supersonic Legend');
  });
});

describe('badgeShape', () => {
  it('gives every tier a family, chevrons for I to III and pips for the division', () => {
    expect(badgeShape(15, 1)).toEqual({
      family: 'diamond',
      chevrons: 3,
      star: false,
      pipsLit: 2,
      pips: true,
    });
    expect(badgeShape(10, 3)).toMatchObject({ family: 'platinum', chevrons: 1, pipsLit: 4 });
    expect(badgeShape(4, null)).toMatchObject({ family: 'silver', chevrons: 1, pipsLit: 0 });
  });

  it('draws a star for Supersonic Legend and nothing for unranked', () => {
    expect(badgeShape(22, 0)).toMatchObject({ family: 'supersonic', star: true, chevrons: 0 });
    expect(badgeShape(0, 0)).toMatchObject({ family: 'unranked', star: false, pips: false });
  });

  it('covers all 23 tiers in order of family', () => {
    const families = TIER_NAMES.map((_, id) => badgeShape(id, 0).family);
    expect(families).toHaveLength(23);
    expect(families.slice(1, 4)).toEqual(['bronze', 'bronze', 'bronze']);
    expect(families[19]).toBe('grand-champion');
  });
});
