import { describe, expect, it } from 'vitest';
import { gaugePath, gaugePercent } from './gauge.ts';

describe('gaugePath', () => {
  it('starts bottom left and ends bottom right, sweeping the long way round', () => {
    const [start, end] = [/^M([\d.]+) ([\d.]+)/, /([\d.]+) ([\d.]+)$/].map((re) =>
      re.exec(gaugePath(200, 86)),
    );
    expect(Number(start?.[1])).toBeCloseTo(100 - 86 * Math.SQRT1_2, 1);
    expect(Number(start?.[2])).toBeCloseTo(100 + 86 * Math.SQRT1_2, 1);
    expect(Number(end?.[1])).toBeCloseTo(100 + 86 * Math.SQRT1_2, 1);
    expect(gaugePath(200, 86)).toContain('A86 86 0 1 1');
  });
});

describe('gaugePercent', () => {
  it('rounds down and reaches 100 only at the next tier', () => {
    expect(gaugePercent(0)).toBe(0);
    expect(gaugePercent(0.4444)).toBe(44);
    expect(gaugePercent(0.999)).toBe(99);
    expect(gaugePercent(1)).toBe(100);
  });
});
