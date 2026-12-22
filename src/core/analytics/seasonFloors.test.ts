import { describe, expect, it } from 'vitest';
import { WORKED } from './fixture.ts';
import { currentFloors, playlistFloors, seasonFloors } from './seasonFloors.ts';

const at = (date: string, rating: number, tierId: number | null) => ({ date, rating, tierId });

describe('seasonFloors, one season', () => {
  it('gives the lowest rating seen in each tier, ascending by tier (worked example)', () => {
    expect(seasonFloors(WORKED, [])).toEqual([
      {
        season: null,
        from: '2026-01-05',
        floors: [
          { tierId: 14, rating: 991 },
          { tierId: 15, rating: 1000 },
        ],
      },
    ]);
  });

  it('skips points with no tier and handles an empty series', () => {
    expect(currentFloors(seasonFloors([at('2026-01-05', 1000, null)], []))).toEqual([]);
    expect(seasonFloors([], [])).toEqual([]);
    expect(currentFloors([])).toEqual([]);
  });

  it('puts a floor above every rating held in a lower tier that season', () => {
    // Champion I held at 1061 on the way down, Diamond III still at 1064 on the way up.
    const points = [
      at('2026-05-16', 1061, 16),
      at('2026-05-20', 1040, 15),
      at('2026-05-25', 1064, 15),
    ];
    expect(currentFloors(seasonFloors(points, []))).toEqual([
      { tierId: 15, rating: 1040 },
      { tierId: 16, rating: 1065 },
    ]);
  });
});

describe('seasonFloors, season by season', () => {
  const starts = [
    { season: 38, date: '2026-09-25' },
    { season: 39, date: '2026-12-10' },
  ];
  const points = [
    at('2026-07-01', 1034, 15),
    at('2026-07-03', 1087, 16),
    at('2026-10-02', 984, 14),
    at('2026-11-06', 1050, 15),
    at('2026-12-16', 1021, 15),
    at('2026-12-21', 1068, 15),
  ];

  it('reads each season from its own points, and names the season and its first day', () => {
    const [first, second, third] = seasonFloors(points, starts);
    expect(first).toEqual({
      season: null,
      from: '2026-07-01',
      floors: [
        { tierId: 15, rating: 1034 },
        { tierId: 16, rating: 1087 },
      ],
    });
    expect(second).toMatchObject({ season: 38, from: '2026-09-25' });
    expect(third).toMatchObject({ season: 39, from: '2026-12-10' });
    // Diamond III is seen in season 38: its floor there is 1050, not 1034 from the season before.
    expect(second?.floors.find((f) => f.tierId === 15)).toEqual({ tierId: 15, rating: 1050 });
  });

  it('keeps the floor of the season before for a tier not seen, while it still fits', () => {
    const [, second, third] = seasonFloors(points, starts);
    // Season 38 saw no Champion: 1087 is kept. Season 39 saw no Diamond II: 984 is kept.
    expect(second?.floors).toEqual([
      { tierId: 14, rating: 984 },
      { tierId: 15, rating: 1050 },
      { tierId: 16, rating: 1087 },
    ]);
    expect(third?.floors).toEqual([
      { tierId: 14, rating: 984 },
      { tierId: 15, rating: 1021 },
      { tierId: 16, rating: 1087 },
    ]);
  });

  it('raises a kept floor above this season, and drops one that no longer fits', () => {
    const later = [...points, at('2026-12-22', 1090, 15), at('2026-12-23', 1000, 14)];
    // Diamond III at 1090: Champion cannot begin at 1087. Diamond II at 1000: its own floor now.
    expect(currentFloors(seasonFloors(later, starts))).toEqual([
      { tierId: 14, rating: 1000 },
      { tierId: 15, rating: 1021 },
      { tierId: 16, rating: 1091 },
    ]);
    const below = [...points, at('2026-12-22', 980, 15)];
    expect(currentFloors(seasonFloors(below, starts)).map((f) => f.tierId)).toEqual([15, 16]);
  });

  it('leaves out a season with no points', () => {
    const seasons = seasonFloors(points.slice(0, 2), starts);
    expect(seasons.map((s) => s.season)).toEqual([null]);
  });
});

describe('seasonFloors with the latest standing', () => {
  const starts = [{ season: 39, date: '2026-12-10' }];
  const points = [
    at('2026-05-16', 1061, 16),
    at('2026-12-16', 1021, 15),
    at('2026-12-21', 1068, 15),
  ];
  const standing = {
    rating: 1068,
    tierId: 15,
    divisionId: 3,
    toNextDivision: 3,
    toPreviousDivision: null,
  };

  it('sets the next tier exactly from the top division', () => {
    const seasons = seasonFloors(points, starts, standing);
    expect(currentFloors(seasons)).toEqual([
      { tierId: 15, rating: 1021 },
      { tierId: 16, rating: 1071 },
    ]);
    // The season before is not touched.
    expect(seasons[0]?.floors).toEqual([{ tierId: 16, rating: 1061 }]);
  });

  it('only raises the next tier from a lower division', () => {
    // Division II, 30 to Division III: Champion begins at 1098 or later.
    const low = { ...standing, divisionId: 1, toNextDivision: 30 };
    expect(currentFloors(seasonFloors(points, starts, low)).at(-1)).toEqual({
      tierId: 16,
      rating: 1098,
    });
    const near = { ...standing, divisionId: 1, toNextDivision: 1 };
    expect(currentFloors(seasonFloors(points, starts, near)).at(-1)).toEqual({
      tierId: 16,
      rating: 1069,
    });
    // With no floor known for the next tier, a lower division does not make one.
    const fresh = seasonFloors(points.slice(1), starts, low);
    expect(currentFloors(fresh).map((f) => f.tierId)).toEqual([15]);
  });

  it('ignores a standing without the points to the next division', () => {
    const none = { ...standing, toNextDivision: null };
    expect(currentFloors(seasonFloors(points, starts, none)).at(-1)).toEqual({
      tierId: 16,
      rating: 1069,
    });
  });

  it('places both floors from the width of the division when both distances are known', () => {
    // Division IV is 1052 to 1071: 19 wide, so Diamond III begins three divisions below 1052.
    const both = { ...standing, toPreviousDivision: 16 };
    expect(currentFloors(seasonFloors(points, starts, both))).toEqual([
      { tierId: 15, rating: 995 },
      { tierId: 16, rating: 1071 },
    ]);
    // Division II, 656 with 17 below and 2 above: 620 to 696.
    const second = {
      rating: 656,
      tierId: 10,
      divisionId: 1,
      toNextDivision: 2,
      toPreviousDivision: 17,
    };
    expect(currentFloors(seasonFloors([at('2026-12-16', 656, 10)], starts, second))).toEqual([
      { tierId: 10, rating: 620 },
      { tierId: 11, rating: 696 },
    ]);
  });

  it('lowers this tier to the start of the division when only that distance is known', () => {
    const down = {
      rating: 969,
      tierId: 14,
      divisionId: 2,
      toNextDivision: null,
      toPreviousDivision: 21,
    };
    const series = [at('2026-12-17', 985, 15), at('2026-12-19', 969, 14)];
    expect(currentFloors(seasonFloors(series, starts, down))).toEqual([
      { tierId: 14, rating: 948 },
      { tierId: 15, rating: 985 },
    ]);
    // A floor already below the division stays; from the first division it is exact.
    const low = [at('2026-12-16', 940, 14), ...series];
    expect(currentFloors(seasonFloors(low, starts, down))[0]).toEqual({ tierId: 14, rating: 940 });
    const first = { ...down, divisionId: 0 };
    expect(currentFloors(seasonFloors(low, starts, first))[0]).toEqual({ tierId: 14, rating: 948 });
  });

  it('drops floors that no longer fit round the corrected one', () => {
    const more = [...points, at('2026-12-17', 1075, 17)];
    expect(currentFloors(seasonFloors(more, starts, standing)).map((f) => f.tierId)).toEqual([
      15, 16, 17,
    ]);
    const high = { ...standing, toNextDivision: 20 };
    expect(currentFloors(seasonFloors(more, starts, high)).map((f) => f.tierId)).toEqual([15, 16]);
  });
});

describe('playlistFloors', () => {
  it('gives the ladder of a playlist that has one, the same over the whole history', () => {
    const { seasons, estimated } = playlistFloors(13, WORKED, [{ season: 39, date: '2026-01-10' }]);
    expect(estimated).toBe(false);
    expect(seasons).toHaveLength(1);
    expect(seasons[0]?.from).toBe('2026-01-05');
    expect(currentFloors(seasons)).toContainEqual({ tierId: 16, rating: 1075 });
    expect(currentFloors(seasons)).toContainEqual({ tierId: 17, rating: 1195 });
  });

  it('gives the ladder with no points yet', () => {
    expect(currentFloors(playlistFloors(11, [], []).seasons)).toHaveLength(22);
  });

  it('estimates from the history for a playlist without a ladder', () => {
    expect(playlistFloors(0, WORKED, [])).toEqual({
      seasons: seasonFloors(WORKED, []),
      estimated: true,
    });
    expect(playlistFloors(null, WORKED, []).estimated).toBe(true);
  });
});
