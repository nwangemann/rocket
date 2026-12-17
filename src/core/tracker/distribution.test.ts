import { describe, expect, it } from 'vitest';
import shape from '../../../fixtures/tracker/distribution.shape.json';
import { parseDistribution } from './distribution.ts';

function clone(value: unknown): any {
  return structuredClone(value);
}

describe('parseDistribution', () => {
  it('reads every tier and division of the fixture in ladder order', () => {
    const { rows, skipped } = parseDistribution(shape);
    expect(skipped).toBe(0);
    // 21 tiers of four divisions, and Supersonic Legend with one.
    expect(rows).toHaveLength(85);
    expect(rows[0]).toEqual({ tierId: 1, division: 0, players: 3718 });
    expect(rows.at(-1)).toEqual({ tierId: 22, division: 0, players: expect.any(Number) });
    const order = rows.map((r) => r.tierId * 4 + r.division);
    expect(order).toEqual(order.toSorted((a, b) => a - b));
  });

  it('puts the rows in ladder order whatever order they come in', () => {
    const json = {
      data: {
        tiers: [
          {
            tierId: 5,
            divisions: [
              { division: 1, players: 7 },
              { division: 0, players: 6 },
            ],
          },
          { tierId: 2, divisions: [{ division: 3, players: 4 }] },
        ],
      },
    };
    expect(parseDistribution(json).rows).toEqual([
      { tierId: 2, division: 3, players: 4 },
      { tierId: 5, division: 0, players: 6 },
      { tierId: 5, division: 1, players: 7 },
    ]);
  });

  it('skips and counts entries out of range, not whole, missing or repeated', () => {
    const json = clone(shape);
    json.data.tiers[0].divisions[0].players = -1;
    json.data.tiers[0].divisions[1].players = 2.5;
    json.data.tiers[0].divisions[2].division = 4;
    json.data.tiers[1].divisions.push({ division: 0, players: 9 });
    json.data.tiers[2].tierId = 23;
    delete json.data.tiers[3].divisions[0].players;
    const parsed = parseDistribution(json);
    // Three in tier 1, the repeat in tier 2, the four divisions of tier 23, one in tier 4.
    expect(parsed.skipped).toBe(3 + 1 + 4 + 1);
    expect(parsed.rows).toHaveLength(85 - 3 - 4 - 1);
    expect(parsed.rows.find((r) => r.tierId === 2 && r.division === 0)?.players).toBe(
      shape.data.tiers[1]?.divisions[0]?.players,
    );
  });

  it('gives nothing for a failed or unreadable response', () => {
    const none = { rows: [], skipped: 0 };
    expect(parseDistribution({ error: '403' })).toEqual(none);
    expect(parseDistribution(null)).toEqual(none);
    expect(parseDistribution({ data: { tiers: 'x' } })).toEqual(none);
    expect(parseDistribution({ data: { tiers: [null, { tierId: 1, divisions: 3 }] } })).toEqual(
      none,
    );
  });
});
