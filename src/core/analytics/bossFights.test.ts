import { describe, expect, it } from 'vitest';
import { bossFights } from './bossFights.ts';

const day = (n: number) => `2026-01-${String(n).padStart(2, '0')}`;
/** Points on consecutive days from `[tierId, divisionId]` pairs. */
const series = (ranks: readonly (readonly [number | null, number | null])[]) =>
  ranks.map(([tierId, divisionId], i) => ({ date: day(i + 1), tierId, divisionId }));

describe('bossFights', () => {
  it('has nothing without a ranked point', () => {
    expect(bossFights([])).toEqual([]);
    expect(
      bossFights(
        series([
          [null, null],
          [0, 0],
        ]),
      ),
    ).toEqual([]);
  });

  it('adds the tier above the highest as a boss that stands', () => {
    expect(bossFights(series([[10, 1]]))).toEqual([
      { tierId: 11, attempts: 0, lastAttempt: null, fellOn: null, atGate: false },
    ]);
  });

  it('counts each visit to the gate that dropped back, then the day the boss fell', () => {
    const bosses = bossFights(
      series([
        [10, 2],
        [10, 3], // at the gate
        [10, 3],
        [10, 2], // first attempt failed, last at the gate on day 3
        [10, 3],
        [9, 3], // second failed on day 5: the top division of a lower tier is not the gate
        [10, 3],
        [11, 0], // falls on day 8
        [10, 3], // dropping back afterwards changes nothing
      ]),
    );
    expect(bosses[0]).toEqual({
      tierId: 11,
      attempts: 2,
      lastAttempt: day(5),
      fellOn: day(8),
      atGate: false,
    });
    // The next boss has been visited once: day 9 is below its gate tier.
    expect(bosses[1]).toEqual({
      tierId: 12,
      attempts: 0,
      lastAttempt: null,
      fellOn: null,
      atGate: false,
    });
  });

  it('says when the latest point is at the gate, without counting it as failed', () => {
    const [boss] = bossFights(
      series([
        [10, 3],
        [10, 1],
        [10, 3],
      ]),
    );
    expect(boss).toMatchObject({ attempts: 1, lastAttempt: day(1), fellOn: null, atGate: true });
  });

  it('fells every tier a jump passes on the same day', () => {
    const bosses = bossFights(
      series([
        [10, 0],
        [12, 1],
      ]),
    );
    expect(bosses.map((b) => [b.tierId, b.fellOn])).toEqual([
      [11, day(2)],
      [12, day(2)],
      [13, null],
    ]);
  });

  it('skips points without a rank inside a visit, and stops at the top tier', () => {
    const [boss] = bossFights(
      series([
        [21, 3],
        [null, null],
        [21, 3],
        [22, 0],
      ]),
    );
    expect(boss).toEqual({
      tierId: 22,
      attempts: 0,
      lastAttempt: null,
      fellOn: day(4),
      atGate: false,
    });
    expect(bossFights(series([[22, 0]]))).toEqual([]);
  });
});
