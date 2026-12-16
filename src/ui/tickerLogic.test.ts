import { describe, expect, it } from 'vitest';
import { series } from '../core/analytics/fixture.ts';
import { repeatsFor, tickerItems } from './tickerLogic.ts';

describe('tickerItems', () => {
  it('shows the rating and the change since the previous point', () => {
    const items = tickerItems([
      {
        id: 13,
        points: series([
          ['2026-01-01', 1000],
          ['2026-01-02', 1021],
        ]),
      },
      {
        id: 11,
        points: series([
          ['2026-01-01', 900],
          ['2026-01-02', 892],
        ]),
      },
      { id: 0, points: series([['2026-01-01', 700]]) },
      { id: 10, points: [] },
    ]);
    expect(items.map((i) => [i.label, i.ratingText, i.changeText, i.tone])).toEqual([
      ['3V3', '1,021', '▲ 21', 'up'],
      ['2V2', '892', '▼ 8', 'down'],
      ['CASUAL', '700', '', 'neutral'],
    ]);
    expect(items[0]?.spoken).toBe('3v3, 1,021, up 21');
    expect(items[1]?.spoken).toBe('2v2, 892, down 8');
  });

  it('marks a flat day', () => {
    const [item] = tickerItems([
      {
        id: 10,
        points: series([
          ['2026-01-01', 5],
          ['2026-01-02', 5],
        ]),
      },
    ]);
    expect(item?.changeText).toBe('● 0');
    expect(item?.spoken).toBe('1v1, 5, no change');
  });
});

describe('repeatsFor', () => {
  it('repeats a short list until there are enough items to fill the strip', () => {
    expect(repeatsFor(4)).toBe(2);
    expect(repeatsFor(3)).toBe(3);
    expect(repeatsFor(10)).toBe(1);
    expect(repeatsFor(0)).toBe(0);
  });
});
