import { describe, expect, it } from 'vitest';
import { formGuide } from './form.ts';
import type { StoredMatch } from './results.ts';

const match = (
  seasonCount: number,
  result: StoredMatch['result'],
  playlistId = 13,
): StoredMatch => ({
  playlistId,
  season: 39,
  seasonCount,
  result,
});

describe('formGuide', () => {
  const stored = [
    match(1, 'loss'),
    match(2, 'win'),
    match(3, 'win'),
    match(4, 'loss'),
    match(5, 'win'),
  ];

  it('gives the latest results oldest first', () => {
    expect(formGuide(stored, 13, 39, 5)).toEqual(['loss', 'win', 'win', 'loss', 'win']);
    expect(formGuide(stored, 13, 39, 5, 3)).toEqual(['win', 'loss', 'win']);
  });

  it('stops at a match that is not stored or has no result', () => {
    expect(formGuide([match(1, 'win'), match(3, 'win'), match(4, 'loss')], 13, 39, 4)).toEqual([
      'win',
      'loss',
    ]);
    expect(formGuide([match(3, 'win'), match(4, null), match(5, 'win')], 13, 39, 5)).toEqual([
      'win',
    ]);
  });

  it('is empty when the latest match is not stored', () => {
    expect(formGuide(stored, 13, 39, 7)).toEqual([]);
  });

  it('reads one playlist and one season only', () => {
    expect(formGuide([...stored, match(6, 'win', 11)], 13, 39, 6)).toEqual([]);
    expect(formGuide(stored, 13, 38, 5)).toEqual([]);
    expect(formGuide(stored, 13, null, 5)).toEqual([]);
    expect(formGuide(stored, 13, 39, null)).toEqual([]);
  });
});
