import { describe, expect, it } from 'vitest';
import {
  calendarAxis,
  datesToLogical,
  fillSlots,
  logicalToSpan,
  logicalToWindow,
  moveToAxis,
  sameRange,
  spanToLogical,
  windowToLogical,
} from './calendarAxis.ts';

// Monday 5 January to Tuesday 20 January 2026.
const FIRST = '2026-01-05';
const LAST = '2026-01-20';

describe('calendarAxis', () => {
  it('has a slot for every day', () => {
    const axis = calendarAxis(FIRST, LAST, 'line');
    expect(axis.slots).toHaveLength(16);
    expect(axis.slots[0]).toBe(FIRST);
    expect(axis.slots.at(-1)).toBe(LAST);
    expect(axis.total).toBe(15);
  });

  it('has a slot for every week, also when the data starts in the middle of one', () => {
    const axis = calendarAxis('2026-01-07', '2026-01-27', 'week');
    expect(axis.slots).toEqual(['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26']);
    expect(axis.edges).toEqual([-2, 5, 12, 19, 26]);
  });

  it('has a slot for every month, over a year end and a February', () => {
    const axis = calendarAxis('2025-12-31', '2026-03-01', 'month');
    expect(axis.slots).toEqual(['2025-12-01', '2026-01-01', '2026-02-01', '2026-03-01']);
    expect(axis.edges).toEqual([-30, 1, 32, 60, 91]);
  });
});

describe('fillSlots', () => {
  it('leaves a bare time where there is no data', () => {
    const axis = calendarAxis('2026-01-05', '2026-01-08', 'line');
    const data = [
      { time: '2026-01-05', value: 1 },
      { time: '2026-01-08', value: 2 },
    ];
    expect(fillSlots(axis, data)).toEqual([
      data[0],
      { time: '2026-01-06' },
      { time: '2026-01-07' },
      data[1],
    ]);
  });
});

describe('visible ranges', () => {
  it('shows whole days, weeks or months for a range of dates', () => {
    expect(datesToLogical(calendarAxis(FIRST, LAST, 'line'), '2026-01-08', LAST)).toEqual({
      from: 3,
      to: 15,
    });
    expect(datesToLogical(calendarAxis(FIRST, LAST, 'week'), '2026-01-14', LAST)).toEqual({
      from: 1,
      to: 2,
    });
  });

  it('gives a window of days back exactly, in every unit', () => {
    for (const unit of ['line', 'week', 'month'] as const) {
      const axis = calendarAxis('2025-10-08', '2026-03-17', unit);
      for (const window of [
        { start: 0, end: axis.total },
        { start: 33, end: 71 },
        { start: 12.5, end: 160 },
      ]) {
        const back = logicalToWindow(axis, windowToLogical(axis, window));
        expect(back.start).toBeCloseTo(window.start, 9);
        expect(back.end).toBeCloseTo(window.end, 9);
      }
    }
  });

  it('shows the whole first and last candle at the ends of the data', () => {
    const axis = calendarAxis('2026-01-07', '2026-01-27', 'week');
    expect(windowToLogical(axis, { start: 0, end: 20 })).toEqual({ from: 0, to: 3 });
  });

  it('puts the same days on axes with different slots, also past the ends', () => {
    const days = calendarAxis('2026-01-07', '2026-01-27', 'line');
    const weeks = calendarAxis('2026-01-07', '2026-01-27', 'week');
    // The whole weeks from Monday 5 January to Sunday 1 February.
    const span = logicalToSpan(weeks, { from: 0, to: 3 });
    expect(span).toEqual({ start: -2, end: 26 });
    expect(spanToLogical(days, span)).toEqual({ from: -2, to: 25 });
  });

  it('keeps the view when the data starts earlier or the unit changes', () => {
    const before = calendarAxis('2026-01-05', '2026-03-20', 'line');
    const after = calendarAxis('2026-01-01', '2026-03-20', 'line');
    expect(moveToAxis(before, after, { from: 10, to: 30 })).toEqual({ from: 14, to: 34 });
    const weeks = calendarAxis('2026-01-05', '2026-03-20', 'week');
    expect(moveToAxis(before, weeks, { from: 7, to: 20 })).toEqual({ from: 1, to: 2 });
  });

  it('treats rounding noise as no change', () => {
    expect(sameRange({ from: 1, to: 2 }, { from: 1 + 1e-9, to: 2 })).toBe(true);
    expect(sameRange({ from: 1, to: 2 }, { from: 1.1, to: 2 })).toBe(false);
  });
});

it('a view past the last day, in the rest of its month, keeps its order', () => {
  const axis = calendarAxis('2026-01-10', '2026-12-15', 'month');
  // Panned past the 15th of December, the last day with data.
  const window = logicalToWindow(axis, { from: 11.6, to: 13 });
  expect(window).toEqual({ start: axis.total, end: axis.total });
  const days = calendarAxis('2026-01-10', '2026-12-15', 'line');
  const { from, to } = windowToLogical(days, window);
  expect(from).toBeLessThanOrEqual(to);
});
