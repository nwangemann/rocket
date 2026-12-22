import { describe, expect, it } from 'vitest';
import { MAIN_PLAYLIST_IDS, PLAYLIST_NAMES, TIER_NAMES } from './constants.ts';
import { divisionStart, ladderFloors, ladderOf, nextDivisionStart, rankAt } from './ladder.ts';

const ids = Object.keys(PLAYLIST_NAMES).map(Number);
const ladders = ids.flatMap((id) => {
  const ladder = ladderOf(id);
  return ladder ? [{ id, ladder }] : [];
});

describe('the ladders', () => {
  it('cover the three main playlists, and not casual', () => {
    for (const id of MAIN_PLAYLIST_IDS) expect(ladderOf(id)).not.toBeNull();
    expect(ladderOf(0)).toBeNull();
    expect(ladderFloors(0)).toBeNull();
  });

  it('have four divisions in every tier and one in the last', () => {
    for (const { ladder } of ladders) {
      expect(ladder).toHaveLength(TIER_NAMES.length - 1);
      ladder.forEach((divisions, row) =>
        expect(divisions).toHaveLength(row === ladder.length - 1 ? 1 : 4),
      );
    }
  });

  it('rise with every division', () => {
    for (const { ladder } of ladders) {
      const cutoffs = ladder.flat();
      cutoffs.forEach((cutoff, i) => {
        if (i > 0) expect(cutoff).toBeGreaterThan(cutoffs[i - 1] ?? Infinity);
      });
    }
  });
});

describe('reading a ladder', () => {
  const standard = ladderOf(13) ?? [];

  it('gives the floor of each tier', () => {
    const floors = ladderFloors(13) ?? [];
    expect(floors).toHaveLength(22);
    expect(floors.find((floor) => floor.tierId === 16)).toEqual({ tierId: 16, rating: 1075 });
    expect(floors.find((floor) => floor.tierId === 17)).toEqual({ tierId: 17, rating: 1195 });
  });

  it('ranks a rating by the last cutoff at or below it', () => {
    expect(rankAt(standard, 1074)).toEqual({ tierId: 15, divisionId: 3 });
    expect(rankAt(standard, 1075)).toEqual({ tierId: 16, divisionId: 0 });
    expect(rankAt(standard, 5000)).toEqual({ tierId: 22, divisionId: 0 });
    expect(rankAt(standard, -500)).toEqual({ tierId: 0, divisionId: 0 });
  });

  it('gives the start of a division and of the one after it', () => {
    expect(divisionStart(standard, 16, 1)).toBe(1094);
    expect(nextDivisionStart(standard, 16, 1)).toBe(1128);
    expect(nextDivisionStart(standard, 16, 3)).toBe(1195);
    expect(nextDivisionStart(standard, 22, 0)).toBeNull();
    expect(divisionStart(standard, 23, 0)).toBeNull();
  });
});
