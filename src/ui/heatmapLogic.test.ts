import { describe, expect, it } from 'vitest';
import { WORKED } from '../core/analytics/fixture.ts';
import {
  cellKind,
  cellLabel,
  heatmap,
  HEATMAP_DAYS,
  intensity,
  intensityCap,
  monthLabels,
  moveDate,
} from './heatmapLogic.ts';

const map = heatmap(WORKED)!;
const on = (date: string) => map.cells.find((c) => c.date === date)!;

describe('heatmap (worked example)', () => {
  it('covers the 365 days ending at the last point, Monday first', () => {
    expect(map.cells).toHaveLength(HEATMAP_DAYS);
    expect(map.last).toBe('2026-01-20');
    expect(map.first).toBe('2025-01-21');
    // 2025-01-21 is a Tuesday: row 1 of the first column (a week starting Monday 2025-01-20).
    expect(map.cells[0]).toMatchObject({ date: '2025-01-21', col: 0, row: 1 });
    // 2026-01-20 is a Tuesday, 52 weeks later.
    expect(map.cells.at(-1)).toMatchObject({ date: '2026-01-20', col: 52, row: 1 });
    expect(map.weeks).toBe(53);
  });

  it('puts the points and their changes on their days and leaves the others empty', () => {
    expect(on('2026-01-06')).toMatchObject({ change: 9, gapDays: 1 });
    expect(on('2026-01-08')).toMatchObject({ change: -18, gapDays: 2 });
    expect(on('2026-01-14')).toMatchObject({ change: 18, gapDays: 2 });
    expect(on('2026-01-05')).toMatchObject({ change: null });
    expect(on('2026-01-05').point).not.toBeNull();
    expect(on('2026-01-07').point).toBeNull();
    expect(cellKind(on('2026-01-06'))).toBe('up');
    expect(cellKind(on('2026-01-08'))).toBe('down');
    expect(cellKind(on('2026-01-05'))).toBe('start');
    expect(cellKind(on('2026-01-07'))).toBe('none');
  });

  it('is null with no points', () => {
    expect(heatmap([])).toBeNull();
  });
});

describe('intensity', () => {
  it('uses the 90th percentile as full strength, with a floor', () => {
    expect(intensityCap([null, 1, -2, 3])).toBe(8);
    const changes = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(intensityCap(changes, 1)).toBe(19);
    expect(intensityCap([], 8)).toBe(8);
  });

  it('runs from 0.22 to 1', () => {
    expect(intensity(0, 10)).toBeCloseTo(0.22, 10);
    expect(intensity(-5, 10)).toBeCloseTo(0.61, 10);
    expect(intensity(30, 10)).toBe(1);
  });
});

describe('moveDate', () => {
  const first = '2025-01-21';
  const last = '2026-01-20';

  it('moves a week left and right and a day up and down, inside the range', () => {
    expect(moveDate('2025-06-10', 'ArrowRight', first, last)).toBe('2025-06-17');
    expect(moveDate('2025-06-10', 'ArrowLeft', first, last)).toBe('2025-06-03');
    expect(moveDate('2025-06-10', 'ArrowDown', first, last)).toBe('2025-06-11');
    expect(moveDate('2025-06-10', 'ArrowUp', first, last)).toBe('2025-06-09');
    expect(moveDate('2026-01-18', 'ArrowRight', first, last)).toBe(last);
    expect(moveDate('2025-01-25', 'ArrowLeft', first, last)).toBe(first);
  });

  it('jumps with Home and End and ignores other keys', () => {
    expect(moveDate('2025-06-10', 'Home', first, last)).toBe(first);
    expect(moveDate('2025-06-10', 'End', first, last)).toBe(last);
    expect(moveDate('2025-06-10', 'a', first, last)).toBeNull();
  });
});

describe('labels', () => {
  it('puts a month label on the column that holds the first of the month', () => {
    const labels = monthLabels(map.cells);
    expect(labels.at(-1)).toEqual({ col: 49, text: 'Jan' });
    expect(labels).toHaveLength(12);
  });

  it('describes a cell for assistive technology', () => {
    expect(cellLabel(on('2026-01-08'), 'Thu 8 Jan 2026')).toBe('Thu 8 Jan 2026: 991, −18');
    expect(cellLabel(on('2026-01-06'), 'Tue 6 Jan 2026')).toBe('Tue 6 Jan 2026: 1009, +9');
    expect(cellLabel(on('2026-01-07'), 'Wed 7 Jan 2026')).toBe(
      'Wed 7 Jan 2026: no rating that day',
    );
  });
});
