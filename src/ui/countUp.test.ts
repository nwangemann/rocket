import { describe, expect, it } from 'vitest';
import { countText, ease, parseCount } from './countUp.ts';

describe('parseCount', () => {
  it('reads whole numbers with a sign or thousands separators', () => {
    expect(parseCount('887')).toEqual({ sign: '', value: 887, grouped: false });
    expect(parseCount('+17')).toEqual({ sign: '+', value: 17, grouped: false });
    expect(parseCount('−39')).toEqual({ sign: '−', value: 39, grouped: false });
    expect(parseCount('3,020')).toEqual({ sign: '', value: 3020, grouped: true });
  });

  it('leaves anything else alone', () => {
    expect(parseCount('—')).toBeNull();
    expect(parseCount('40.9%')).toBeNull();
  });
});

describe('countText', () => {
  it('starts at zero without a sign and ends on the text itself', () => {
    expect(countText('+17', 0)).toBe('0');
    expect(countText('+17', 1)).toBe('+17');
    expect(countText('−39', 1)).toBe('−39');
  });

  it('keeps the sign and the grouping part-way', () => {
    expect(countText('−100', 0.5)).toBe(`−${Math.round(100 * ease(0.5))}`);
    expect(countText('3,020', 0.5)).toBe(Math.round(3020 * ease(0.5)).toLocaleString('en-US'));
  });

  it('passes text it cannot count straight through', () => {
    expect(countText('—', 0.3)).toBe('—');
  });
});
