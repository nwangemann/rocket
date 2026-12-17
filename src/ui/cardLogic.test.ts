import { describe, expect, it } from 'vitest';
import { cardData, cardFileName, seasonRecord, type CardInput } from './cardLogic.ts';

const input: CardInput = {
  player: 'DemoPlayer',
  playlistId: 13,
  points: [
    { date: '2026-12-01', rating: 1000, tierId: 15, divisionId: 1 },
    { date: '2026-12-15', rating: 1058, tierId: 15, divisionId: 3 },
  ],
  results: [
    { date: '2026-09-30', wins: 9, losses: 9 },
    { date: '2026-10-01', wins: 3, losses: 1 },
    { date: '2026-12-15', wins: 2, losses: 4 },
  ],
  seasonMarkers: [
    { season: 38, date: '2026-07-01' },
    { season: 39, date: '2026-10-01' },
  ],
  snapshot: { season: 39, matchesPlayed: 123, seasonPeak: 1061 },
  sheet: {
    attributes: [
      { axis: 'goals', score: 13, ratio: 1.3 },
      { axis: 'saves', score: 15, ratio: 1.5 },
    ],
    top: ['saves', 'goals'],
  },
};

describe('seasonRecord', () => {
  it('adds the results from the day the season began', () => {
    expect(seasonRecord(input.results, input.seasonMarkers, 39)).toEqual({ wins: 5, losses: 5 });
  });

  it('is null without the season start or a result in it', () => {
    expect(seasonRecord(input.results, input.seasonMarkers, 40)).toBeNull();
    expect(seasonRecord([], input.seasonMarkers, 39)).toBeNull();
  });
});

describe('cardData', () => {
  it('shows the latest rating and rank, the attributes and the season record', () => {
    const card = cardData(input);
    expect(card).toMatchObject({
      player: 'DemoPlayer',
      playlist: 'Ranked Standard 3v3',
      rating: '1058',
      rank: 'Diamond III, Division IV',
      tierId: 15,
      className: 'Keeper-Striker',
      season: 'Season 25',
      record: ['123 matches', '5 W – 5 L', 'Peak 1061'],
      asOf: '15 Dec 2026',
    });
    expect(card?.attributes).toEqual([
      { name: 'Striker', score: '13' },
      { name: 'Playmaker', score: '—' },
      { name: 'Keeper', score: '15' },
      { name: 'Volume', score: '—' },
      { name: 'Clutch', score: '—' },
      { name: 'Accuracy', score: '—' },
    ]);
    expect(card?.description).toBe(
      'DemoPlayer, Ranked Standard 3v3: rating 1058, Diamond III, Division IV. class Keeper-Striker. Striker 13, Playmaker —, Keeper 15, Volume —, Clutch —, Accuracy —. Season 25: 123 matches, 5 W – 5 L, Peak 1061. as of 15 Dec 2026.',
    );
  });

  it('does without a sheet, a snapshot or a name, and is null without a point', () => {
    const bare = cardData({ ...input, player: null, sheet: null, snapshot: null });
    expect(bare).toMatchObject({ player: 'Player', className: null, season: null, record: [] });
    expect(bare?.attributes.every((a) => a.score === '—')).toBe(true);
    expect(cardData({ ...input, points: [] })).toBeNull();
  });

  it('names the saved file after the playlist only', () => {
    expect(cardFileName(13)).toBe('rocket-card-13.png');
  });
});
