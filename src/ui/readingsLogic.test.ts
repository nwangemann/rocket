import { describe, expect, it } from 'vitest';
import { addDays } from '../core/analytics/dates.ts';
import { marketReadings, splitReadings } from './readingsLogic.ts';

const series = (ratings: readonly number[]) =>
  ratings.map((rating, i) => ({ date: addDays('2026-01-05', i), rating }));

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
