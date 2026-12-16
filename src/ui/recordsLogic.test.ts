import { describe, expect, it } from 'vitest';
import { WORKED } from '../core/analytics/fixture.ts';
import { records } from '../core/analytics/records.ts';
import { recordItems, viewAround } from './recordsLogic.ts';

describe('recordItems (worked example)', () => {
  const items = recordItems(records(WORKED));

  it('lists the five records with the numbers of the design', () => {
    expect(items.map((i) => [i.id, i.value, i.date])).toEqual([
      ['best', '+18', '2026-01-14'],
      ['worst', '−18', '2026-01-08'],
      ['rise', '2 points', '2026-01-13'],
      ['drawdown', '−18', '2026-01-08'],
      ['high', '1018', '2026-01-14'],
    ]);
  });

  it('says when the drawdown recovered', () => {
    expect(items.find((i) => i.id === 'drawdown')?.detail).toBe(
      'Low on 8 Jan 2026, back at the peak after 6 days',
    );
  });

  it('leaves out records that do not exist', () => {
    expect(recordItems(records([]))).toEqual([]);
  });
});

describe('viewAround', () => {
  it('centres on the day when there is room', () => {
    expect(viewAround('2026-01-01', '2026-12-31', '2026-06-15', 60)).toEqual({
      from: '2026-05-16',
      to: '2026-07-15',
    });
  });

  it('keeps the view inside the series', () => {
    expect(viewAround('2026-01-01', '2026-12-31', '2026-01-03', 60)).toEqual({
      from: '2026-01-01',
      to: '2026-03-02',
    });
    expect(viewAround('2026-01-01', '2026-12-31', '2026-12-30', 60)).toEqual({
      from: '2026-11-01',
      to: '2026-12-31',
    });
  });

  it('never goes narrower than the minimum or wider than the series', () => {
    expect(viewAround('2026-01-01', '2026-12-31', '2026-06-15', 5).to).toBe('2026-06-30');
    expect(viewAround('2026-01-01', '2026-01-20', '2026-01-10', 90)).toEqual({
      from: '2026-01-01',
      to: '2026-01-20',
    });
  });
});
