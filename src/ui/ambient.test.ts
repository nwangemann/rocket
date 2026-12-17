import { describe, expect, it } from 'vitest';
import { ambientStored } from './ambient.ts';

describe('ambientStored', () => {
  it('is on unless the stored choice is off', () => {
    expect(ambientStored(null)).toBe(true);
    expect(ambientStored('anything')).toBe(true);
    expect(ambientStored('off')).toBe(false);
  });
});
