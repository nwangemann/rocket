// The one way to read and set a chart's visible range.
//
// The library applies a new range on the next animation frame and until then still answers with
// the old one, whose slots may belong to another axis. Here a range counts from the moment it is
// set, and listeners hear of it once the chart really shows it.

import type { IChartApi } from 'lightweight-charts';
import type { LogicalRange } from './calendarAxis.ts';

type Waiting = { range: LogicalRange | null; listeners: Set<() => void> };

const charts = new WeakMap<IChartApi, Waiting>();

function stateOf(chart: IChartApi): Waiting {
  let state = charts.get(chart);
  if (!state) {
    state = { range: null, listeners: new Set() };
    charts.set(chart, state);
  }
  return state;
}

/** The range the chart shows, or the one it is about to show. */
export function currentRange(chart: IChartApi): LogicalRange | null {
  return stateOf(chart).range ?? chart.timeScale().getVisibleLogicalRange();
}

export function showRange(chart: IChartApi, range: LogicalRange): void {
  const state = stateOf(chart);
  const scheduled = state.range !== null;
  state.range = range;
  chart.timeScale().setVisibleLogicalRange(range);
  if (scheduled) return;
  // The library asked for its frame first, so it has applied the range when this runs.
  requestAnimationFrame(() => {
    state.range = null;
    for (const listener of state.listeners) listener();
  });
}

/** Calls the listener after every change of the visible range. Returns a function that stops it. */
export function watchRange(chart: IChartApi, listener: () => void): () => void {
  const state = stateOf(chart);
  const onChange = () => {
    if (!state.range) listener();
  };
  state.listeners.add(listener);
  chart.timeScale().subscribeVisibleLogicalRangeChange(onChange);
  return () => {
    state.listeners.delete(listener);
    chart.timeScale().unsubscribeVisibleLogicalRangeChange(onChange);
  };
}
