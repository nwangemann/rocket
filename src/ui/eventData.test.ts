import { describe, expect, it } from 'vitest';
import { rankEvents } from '../core/analytics/rankEvents.ts';
import { WORKED } from '../core/analytics/fixture.ts';
import {
  eventMarks,
  eventNames,
  labelLeft,
  nearAny,
  ribbonItems,
  ribbonRuns,
  tierChangeEvents,
} from './eventData.ts';

const events = rankEvents(WORKED);

describe('eventMarks', () => {
  it('hangs each mark from the rating on a line', () => {
    expect(eventMarks(events, WORKED, 'line')).toEqual([
      { time: '2026-01-06', kind: 'high', price: 1009 },
      { time: '2026-01-08', kind: 'down', price: 991 },
      { time: '2026-01-12', kind: 'up', price: 1000 },
      { time: '2026-01-14', kind: 'up', price: 1018 },
      { time: '2026-01-14', kind: 'high', price: 1018 },
    ]);
  });

  it('puts the marks on the weekly candle holding the day, one per kind (worked example)', () => {
    // Weeks: 01-05 (O 1000 H 1009 L 991), 01-12 (H 1018 L 991).
    expect(eventMarks(events, WORKED, 'week')).toEqual([
      { time: '2026-01-05', kind: 'high', price: 1009 },
      { time: '2026-01-05', kind: 'down', price: 1009 },
      { time: '2026-01-12', kind: 'up', price: 991 },
      { time: '2026-01-12', kind: 'high', price: 1018 },
    ]);
  });
});

describe('ribbon', () => {
  it('has one item per day on a line and the tier at the end of each candle', () => {
    expect(ribbonItems(WORKED, 'line').map((i) => i.tierId)).toEqual([15, 15, 14, 15, 15, 15]);
    expect(ribbonItems(WORKED, 'week')).toEqual([
      { time: '2026-01-05', tierId: 14 },
      { time: '2026-01-12', tierId: 15 },
      { time: '2026-01-19', tierId: 15 },
    ]);
  });

  it('merges neighbours in the same tier family into runs and skips items with no tier', () => {
    expect(ribbonRuns(ribbonItems(WORKED, 'line'))).toEqual([
      { from: 0, to: 5, family: 'diamond' },
    ]);
    expect(
      ribbonRuns([
        { time: 'a', tierId: 7 },
        { time: 'b', tierId: 8 },
        { time: 'c', tierId: 10 },
        { time: 'd', tierId: null },
        { time: 'e', tierId: 10 },
      ]),
    ).toEqual([
      { from: 0, to: 1, family: 'gold' },
      { from: 2, to: 2, family: 'platinum' },
      { from: 4, to: 4, family: 'platinum' },
    ]);
  });
});

describe('eventNames', () => {
  it('lists the kinds that fall in the span, in a fixed order', () => {
    expect(eventNames(events, '2026-01-14', '2026-01-15')).toEqual(['Rank up', 'New high']);
    expect(eventNames(events, '2026-01-05', '2026-01-12')).toEqual(['Rank down', 'New high']);
    expect(eventNames(events, '2026-01-15', null)).toEqual([]);
  });
});

describe('tierChangeEvents', () => {
  it('drops moves between divisions of one tier and keeps tier changes and highs', () => {
    // 01-14 is division I to II of tier 15: no tier change. 01-08 and 01-12 change tier.
    expect(tierChangeEvents(events, WORKED).map((e) => `${e.date} ${e.kind}`)).toEqual([
      '2026-01-06 high',
      '2026-01-08 down',
      '2026-01-12 up',
      '2026-01-14 high',
    ]);
  });
});

describe('label placement', () => {
  it('keeps a label inside the plot', () => {
    expect(labelLeft(100, 60, 800)).toBe(70);
    expect(labelLeft(5, 60, 800)).toBe(4);
    expect(labelLeft(790, 60, 800)).toBe(736);
  });

  it('finds a neighbour within the gap', () => {
    expect(nearAny(100, [160, 300], 50)).toBe(false);
    expect(nearAny(100, [160, 130], 50)).toBe(true);
    expect(nearAny(100, [], 50)).toBe(false);
  });
});
