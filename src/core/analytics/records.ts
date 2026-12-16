import { dailyChanges } from './dailyChanges.ts';
import { daysBetween } from './dates.ts';
import { drawdown } from './drawdown.ts';
import type { DailyChange, DailyPoint, Records } from './types.ts';

/**
 * The five records of a series. Ties go to the earlier day. A rise or fall of zero is no record,
 * so a series that never rose has no best day.
 */
export function records(points: readonly Pick<DailyPoint, 'date' | 'rating'>[]): Records {
  const changes = dailyChanges(points);
  let best: DailyChange | null = null;
  let worst: DailyChange | null = null;
  for (const change of changes) {
    if (change.change > 0 && (!best || change.change > best.change)) best = change;
    if (change.change < 0 && (!worst || change.change < worst.change)) worst = change;
  }

  let longest: Records['longestRise'] = null;
  let run: { length: number; from: string; to: string } | null = null;
  for (const change of changes) {
    if (change.change > 0) {
      run = run
        ? { length: run.length + 1, from: run.from, to: change.date }
        : { length: 1, from: change.date, to: change.date };
      if (!longest || run.length > longest.length) longest = run;
    } else run = null;
  }

  const { points: rows } = drawdown(points);
  let low = rows[0];
  for (const row of rows) if (low && row.dd < low.dd) low = row;
  let deepest: Records['deepestDrawdown'] = null;
  if (low && low.dd < 0) {
    const trough = low;
    const back = rows.find((row) => row.date > trough.date && row.rating >= trough.peak);
    deepest = {
      depth: trough.dd,
      date: trough.date,
      recoveredOn: back?.date ?? null,
      recoveryDays: back ? daysBetween(trough.date, back.date) : null,
    };
  }

  let high: Records['highest'] = null;
  for (const point of points)
    if (!high || point.rating > high.rating) high = { rating: point.rating, date: point.date };

  return {
    bestDay: best,
    worstDay: worst,
    longestRise: longest,
    deepestDrawdown: deepest,
    highest: high,
  };
}
