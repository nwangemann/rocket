import { describe, expect, it } from 'vitest';
import { addDays } from '../core/analytics/dates.ts';
import {
  marketReadings,
  paceReadings,
  reportReadings,
  rivalryReadings,
  splitReadings,
} from './readingsLogic.ts';

const series = (ratings: readonly number[]) =>
  ratings.map((rating, i) => ({ date: addDays('2026-01-05', i), rating }));

const flat = (rating: number, days: number) => series(Array.from({ length: days }, () => rating));

describe('marketReadings', () => {
  it('has nothing without a point, and says what each reading needs', () => {
    expect(marketReadings([])).toEqual([]);
    expect(marketReadings(series([100, 110])).map((r) => [r.label, r.value, r.detail])).toEqual([
      ['Momentum', '—', 'Needs 15 days played'],
      ['Typical swing', '—', 'Needs 5 days played in the last 30'],
      ['Support', '100–109', '1 day spent there, the most below the current rating'],
      ['Resistance', '—', 'No days spent above the current rating'],
    ]);
  });

  it('reads a steady climb as stretched, with its usual swing', () => {
    const readings = marketReadings(series(Array.from({ length: 20 }, (_, i) => 1000 + 5 * i)));
    expect(readings[0]).toMatchObject({
      value: '100',
      detail: 'Stretched after a run up. Strength index of 0 to 100 over 14 days played',
    });
    expect(readings[1]).toMatchObject({
      value: '±5 a day',
      detail: 'As usual: ±5 over the whole history',
    });
  });
});

describe('splitReadings', () => {
  it('has nothing without a point, and says what each split needs', () => {
    expect(splitReadings([])).toEqual([]);
    expect(splitReadings(series([100, 110])).map((r) => [r.label, r.value, r.detail])).toEqual([
      ['Best weekday', '—', 'Needs 3 days played on each of two weekdays'],
      ['Worst weekday', '—', 'Needs 3 days played on each of two weekdays'],
      ['After a +20 day', '—', 'Needs 3 days of +20 or more with a day played after'],
      ['After a −20 day', '—', 'Needs 3 days of −20 or worse with a day played after'],
    ]);
  });

  it('names the best and worst weekday and reads the day after a big day', () => {
    // 2026-01-05 is a Monday. Each week: +25 on Tuesday, −5 on Wednesday, −20 on Thursday, +3 on Friday.
    const ratings = [1000];
    for (let week = 0; week < 4; week += 1) {
      const start = ratings.at(-1) ?? 0;
      ratings.push(start + 25, start + 20, start, start + 3, start + 3, start + 3, start + 3);
    }
    expect(splitReadings(series(ratings)).map((r) => [r.value, r.detail])).toEqual([
      ['Tuesday', '+25 a day on average over 4 Tuesdays played'],
      ['Thursday', '−20 a day on average over 4 Thursdays played'],
      ['−5', 'The average of the next day played, after 4 days of +20 or more'],
      ['+3', 'The average of the next day played, after 4 days of −20 or worse'],
    ]);
  });
});

describe('rivalryReadings', () => {
  it('has nothing unless both 2v2 and 3v3 have a point', () => {
    expect(rivalryReadings([{ playlistId: 11, points: flat(1000, 3) }], null)).toEqual([]);
  });

  it('gives the gap now, before and at its widest, and the playlist carrying the season', () => {
    const doubles = series(Array.from({ length: 41 }, (_, i) => (i < 5 ? 1100 : 1000 + i)));
    const readings = rivalryReadings(
      [
        { playlistId: 10, points: flat(800, 41) },
        { playlistId: 11, points: doubles },
        { playlistId: 13, points: flat(1020, 41) },
      ],
      '2026-01-25',
    );
    expect(readings.map((r) => [r.label, r.value, r.detail])).toEqual([
      ['Gap now', '20', 'Ranked Doubles 2v2 ahead'],
      ['30 days before', '10', 'Ranked Standard 3v3 ahead. The gap has widened by 10 since'],
      ['Widest gap', '80', 'Ranked Doubles 2v2 ahead, on 5 Jan 2026'],
      [
        'Carrying the season',
        'Ranked Doubles 2v2',
        '+21 since the season began on 25 Jan 2026, the most of the main playlists',
      ],
    ]);
    expect(
      rivalryReadings(
        [
          { playlistId: 11, points: flat(5, 2) },
          { playlistId: 13, points: flat(5, 2) },
        ],
        null,
      ).map((r) => r.detail),
    ).toEqual([
      'Level',
      'Needs both playlists 30 days back',
      'Level, on 5 Jan 2026',
      'Needs the day the season began',
    ]);
  });
});

describe('paceReadings', () => {
  it('has nothing without a point, and says what a short series needs', () => {
    expect(paceReadings([])).toEqual([]);
    expect(paceReadings(series([100, 110])).map((r) => [r.label, r.value, r.detail])).toEqual([
      ['Pace', '—', 'Needs 30 days of history'],
      ['In 4 weeks', '—', 'Needs 10 past stretches of 4 weeks'],
      ['Back to the peak', 'At the peak', '110, reached on 6 Jan 2026'],
    ]);
  });

  it('gives the pace, the range four weeks on and the weeks back to the peak', () => {
    // Up 2 a day for 60 days to 1120, a drop of 30, then up 1 a day for 30 days to 1120 − 30 + 30.
    const up = Array.from({ length: 61 }, (_, i) => 1000 + 2 * i);
    const back = Array.from({ length: 31 }, (_, i) => 1080 + i);
    expect(paceReadings(series([...up, ...back])).map((r) => [r.value, r.detail])).toEqual([
      ['+7 a week', '+30 over the last 30 days'],
      [
        expect.stringMatching(/^\d+–\d+$/),
        expect.stringMatching(
          /^Near \d+ most likely: the middle half of 64 past stretches of 4 weeks$/,
        ),
      ],
      ['About 2 weeks', 'At this pace. The peak is 1120, reached on 6 Mar 2026'],
    ]);
    expect(paceReadings(series([...up, 1000])).at(-1)).toMatchObject({
      value: '—',
      detail: 'Not at this pace. The peak is 1120, reached on 6 Mar 2026',
    });
  });
});

const row = (
  season: number,
  playlistId: number,
  rating: number,
  matches: number,
  peak = rating,
) => ({
  season,
  playlistId,
  rating,
  matchesPlayed: matches,
  seasonPeak: peak,
});

describe('reportReadings', () => {
  it('has nothing without a season', () => {
    expect(reportReadings([row(20, 13, 1000, 50)], null)).toEqual([]);
  });

  it('grades each playlist played in the season, main playlists first', () => {
    const rows = [
      row(19, 13, 1000, 300),
      row(20, 28, 700, 1),
      row(20, 13, 1080, 200, 1085),
      row(20, 11, 900, 0),
      row(20, 10, 800, 40, 900),
    ];
    expect(reportReadings(rows, 20).map((r) => [r.label, r.value, r.detail])).toEqual([
      ['Ranked Duel 1v1', 'D', 'No season before · peak 900 · 40 matches · score 52'],
      ['Ranked Standard 3v3', 'A', '+80 on the season before · peak 1085 · 200 matches · score 90'],
      ['Rumble', 'C', 'No season before · peak 700 · 1 match · score 60'],
    ]);
  });
});
