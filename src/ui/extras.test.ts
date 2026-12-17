import { describe, expect, it } from 'vitest';
import { extrasStored, withExtra } from './extras.ts';

describe('extrasStored', () => {
  it('is empty without a stored choice', () => {
    expect(extrasStored(null)).toEqual([]);
    expect(extrasStored('')).toEqual([]);
  });

  it('reads known ids in the fixed order and ignores the rest', () => {
    expect(extrasStored('character,boss')).toEqual(['boss', 'character']);
    expect(extrasStored('boss,other')).toEqual(['boss']);
  });
});

describe('withExtra', () => {
  it('switches one panel on or off and keeps the others', () => {
    expect(withExtra([], 'character', true)).toEqual(['character']);
    expect(withExtra(['character'], 'boss', true)).toEqual(['boss', 'character']);
    expect(withExtra(['boss', 'character'], 'boss', false)).toEqual(['character']);
    expect(withExtra(['boss'], 'boss', true)).toEqual(['boss']);
  });
});
