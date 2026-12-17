import { describe, expect, it } from 'vitest';
import { population } from '../core/analytics/population.ts';
import { belowLine, curveLabel, curveShape, sourceLine, trackerLine } from './populationLogic.ts';

// Gold I div 1 and 2 (tier 7), Gold II div 1 (tier 8), Platinum I div 1 (tier 10).
const rows = [
  { tierId: 7, division: 0, players: 100 },
  { tierId: 7, division: 1, players: 200 },
  { tierId: 8, division: 0, players: 400 },
  { tierId: 10, division: 0, players: 300 },
];

const sync = (syncId: number, tierId: number | null, divisionId: number | null) => ({
  syncId,
  localDate: `2026-12-0${syncId}`,
  rows,
  tierId,
  divisionId,
  percentile: 61.2,
});

const pop = population(13, [sync(1, 7, 0), sync(2, 7, 1), sync(3, 8, 0)]);

describe('curveShape', () => {
  if (!pop) throw new Error('no population');
  const shape = curveShape(pop, 300, 100);

  it('spaces the rows evenly with the largest bucket at the top', () => {
    expect(shape.line).toBe('0.0,75.0 100.0,50.0 200.0,0.0 300.0,25.0');
  });

  it('has one band per tier, each running to the next tier', () => {
    expect(shape.bands.map((b) => [b.tierId, b.family])).toEqual([
      [7, 'gold'],
      [8, 'gold'],
      [10, 'platinum'],
    ]);
    expect(shape.bands[0]?.points).toBe('0.0,100 0.0,75.0 100.0,50.0 200.0,0.0 200.0,100');
    expect(shape.bands[2]?.points).toBe('300.0,100 300.0,25.0 300.0,100');
  });

  it('names each family once, centred on its rows', () => {
    expect(shape.ticks).toEqual([
      { family: 'gold', label: 'Gold', x: 100 },
      { family: 'platinum', label: 'Platinum', x: 300 },
    ]);
  });

  it('puts the marker on the curve and the trail with older dots fainter', () => {
    expect(shape.marker).toEqual({ x: 200, y: 0 });
    expect(shape.trail.map((d) => [d.x, d.y])).toEqual([
      [0, 75],
      [100, 50],
    ]);
    const [older, newer] = shape.trail;
    expect(older?.opacity).toBeLessThan(newer?.opacity ?? 0);
    expect(older?.label).toBe('2026-12-01: Gold I div 1');
  });

  it('has no marker when the place is not in the rows', () => {
    const off = population(13, [sync(1, 9, 0)]);
    if (!off) throw new Error('no population');
    expect(curveShape(off, 300, 100).marker).toBeNull();
  });
});

describe('text', () => {
  if (!pop) throw new Error('no population');

  it('gives the share below the player beside Tracker', () => {
    expect(belowLine(pop)).toBe('30.0% of players are below you');
    expect(trackerLine(61.2)).toBe('Tracker: Top 39%');
    expect(trackerLine(null)).toBeNull();
  });

  it('has no share line without a rank', () => {
    const unranked = population(13, [sync(1, null, null)]);
    if (!unranked) throw new Error('no population');
    expect(belowLine(unranked)).toBeNull();
    expect(curveLabel(unranked)).toBe('1,000 players by tier and division');
  });

  it('labels the curve and its source', () => {
    expect(curveLabel(pop)).toBe('1,000 players by tier and division; you are Gold II div 1');
    expect(sourceLine(pop)).toBe(
      '1,000 players on 2026-12-03; faint dots: your place at the 2 earlier syncs.',
    );
  });
});
