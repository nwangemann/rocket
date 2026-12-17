import { describe, expect, it } from 'vitest';
import { EXTRAS, extrasStored, extrasValue, withExtra } from './extras.ts';

describe('extrasStored', () => {
  it('shows every panel without a stored choice', () => {
    expect(extrasStored(null)).toEqual([...EXTRAS]);
    expect(extrasStored('')).toEqual([...EXTRAS]);
  });

  it('leaves out the panels listed and ignores unknown ids', () => {
    expect(extrasStored('character,boss,other')).toEqual(
      EXTRAS.filter((extra) => extra !== 'boss' && extra !== 'character'),
    );
  });

  it('shows none for the value that switches all off', () => {
    expect(extrasStored('all')).toEqual([]);
  });
});

describe('extrasValue', () => {
  it('lists the panels switched off, and is null when none is', () => {
    expect(extrasValue([...EXTRAS])).toBeNull();
    expect(extrasValue(EXTRAS.filter((extra) => extra !== 'quests'))).toBe('quests');
    expect(extrasStored(extrasValue(['boss']))).toEqual(['boss']);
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
