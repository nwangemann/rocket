import type { IChartApi } from 'lightweight-charts';
import {
  logicalToSpan,
  sameRange,
  spanToLogical,
  type CalendarAxis,
  type LogicalRange,
} from './calendarAxis.ts';
import { currentRange, showRange, watchRange } from './chartRange.ts';

export type AxisChart = { chart: IChartApi; axis: CalendarAxis };

/**
 * Makes two charts show the same days: panning or zooming either one moves the other. Their slots
 * may differ (candles above, days below); both axes must start on the same day. Returns a function
 * that undoes it.
 */
export function linkCharts(a: AxisChart, b: AxisChart): () => void {
  // The range each chart was last given. A chart reports it a frame later, when the other may have
  // moved on; that report is an echo and is not sent back.
  const given = new Map<IChartApi, LogicalRange>();

  const follow = (from: AxisChart, to: AxisChart) => () => {
    const range = currentRange(from.chart);
    if (!range) return;
    const echo = given.get(from.chart);
    if (echo && sameRange(echo, range)) return;
    given.delete(from.chart);
    const next = spanToLogical(to.axis, logicalToSpan(from.axis, range));
    const now = currentRange(to.chart);
    given.set(to.chart, next);
    if (!now || !sameRange(now, next)) showRange(to.chart, next);
  };

  const aToB = follow(a, b);
  const stopA = watchRange(a.chart, aToB);
  const stopB = watchRange(b.chart, follow(b, a));
  aToB();
  return () => {
    stopA();
    stopB();
  };
}
