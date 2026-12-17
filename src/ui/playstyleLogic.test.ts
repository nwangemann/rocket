import { describe, expect, it } from 'vitest';
import { addDays } from '../core/analytics/dates.ts';
import { type CleanInterval, playstyle } from '../core/analytics/playstyle.ts';
import {
  needsLine,
  playstyleRows,
  radarShape,
  rateText,
  ratioText,
  sparks,
} from './playstyleLogic.ts';

const day = (i: number, matches: number, change: number, goals: number): CleanInterval => ({
  date: addDays('2026-01-01', i),
  playlistId: 13,
  matches,
  change,
  counts: { goals, assists: matches, saves: 2, shots: goals * 2 + 2, mvps: 0 },
});

/** 20 days: the first 10 with 1 goal a match and +9 a match, the last 10 with none and −2. */
const days = Array.from({ length: 20 }, (_, i) => (i < 10 ? day(i, 2, 18, 2) : day(i, 4, -8, 0)));

describe('text', () => {
  it('writes rates, shooting as a percentage, and the ratio as a signed percentage', () => {
    expect(rateText('goals', 0.8)).toBe('0.80');
    expect(rateText('shooting', 0.4187)).toBe('42%');
    expect(rateText('saves', null)).toBe('—');
    expect(ratioText(1.124)).toBe('+12%');
    expect(ratioText(0.92)).toBe('−8%');
    expect(ratioText(1)).toBe('0%');
    expect(ratioText(null)).toBe('—');
  });

  it('says how many days there are so far', () => {
    expect(needsLine(10)).toBe('Needs 20 days on which only one playlist was played (10 so far).');
  });
});

describe('playstyleRows', () => {
  it('has a row per axis with a long-run above 0, and the split where both sides have 10', () => {
    const rows = playstyleRows(playstyle(days, '2026-01-20'));
    expect(rows.map((r) => r.axis)).toEqual(['goals', 'assists', 'saves', 'shots', 'shooting']);
    expect(rows[0]).toMatchObject({ label: 'Goals', longRun: '0.33' });
    expect(rows[0]?.split).toMatchObject({ above: '+9.0', atOrBelow: '−2.0' });
    expect(rows[1]?.split).toBeNull();
  });
});

describe('radarShape', () => {
  it('puts the first spoke straight up and the long-run ring at half the outer radius', () => {
    const shape = radarShape(
      [
        { axis: 'goals', longRun: 1, recent: 2, ratio: 2 },
        { axis: 'saves', longRun: 1, recent: 0.5, ratio: 0.5 },
      ],
      100,
    );
    expect(shape.spokes[0]).toMatchObject({ x: 50, y: 14 });
    expect(shape.ring).toBe('50.0,32.0 50.0,68.0');
    expect(shape.recent).toBe('50.0,14.0 50.0,59.0');
  });

  it('has no recent polygon when not compared', () => {
    expect(radarShape([{ axis: 'goals', longRun: 1, recent: null, ratio: null }], 100).recent).toBe(
      null,
    );
  });
});

describe('sparks', () => {
  it('draws each rolling rate across the shared dates with the long run as a guide', () => {
    const lines = sparks(playstyle(days, '2026-01-20'), '2026-01-01', '2026-01-20', 190, 40);
    expect(lines.map((l) => l.axis)).toEqual(['goals', 'assists', 'saves', 'shots', 'shooting']);
    const goals = lines[0];
    // Windows from 5 days: the first point is 2026-01-05, at x = 4 / 19 of the width.
    expect(goals?.line.startsWith('40.0,')).toBe(true);
    expect(goals?.line.endsWith('190.0,37.0')).toBe(true);
    expect(goals?.last).toBe('0.33');
    expect(goals?.description).toBe('Goals, 30-day rate: 0.33 on 2026-01-20, long run 0.33');
  });
});
