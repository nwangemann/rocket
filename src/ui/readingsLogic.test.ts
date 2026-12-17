import { describe, expect, it } from 'vitest';
import { addDays } from '../core/analytics/dates.ts';
import { marketReadings } from './readingsLogic.ts';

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
