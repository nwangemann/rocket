import { describe, expect, it } from 'vitest';
import { characterView } from './characterLogic.ts';

describe('characterView', () => {
  const view = characterView({
    attributes: [
      { axis: 'goals', score: 13, ratio: 1.3 },
      { axis: 'saves', score: 15, ratio: 1.54 },
      { axis: 'shots', score: 8, ratio: 0.8 },
    ],
    top: ['saves', 'goals'],
  });

  it('names the class from the top two attributes', () => {
    expect(view.className).toBe('Keeper-Striker');
    expect(characterView({ attributes: [], top: null }).className).toBeNull();
  });

  it('gives each attribute its name, source, bar and change on the long run', () => {
    expect(view.rows[1]).toEqual({
      axis: 'saves',
      name: 'Keeper',
      from: 'Saves per match',
      score: 15,
      percent: 75,
      note: '+54% on your long run',
    });
    expect(view.rows[2]).toMatchObject({
      name: 'Volume',
      percent: 40,
      note: '−20% on your long run',
    });
  });
});
