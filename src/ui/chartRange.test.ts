import type { IChartApi } from 'lightweight-charts';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { calendarAxis, type LogicalRange } from './calendarAxis.ts';
import { currentRange, showRange, watchRange } from './chartRange.ts';
import { linkCharts } from './linkCharts.ts';

let frames: (() => void)[] = [];

/** Runs the animation frame; callbacks it adds wait for the next one. */
function frame() {
  const due = frames;
  frames = [];
  for (const run of due) run();
}

/** Like the library: a new range is applied, and reported, on the next animation frame. */
function fakeChart(start: LogicalRange) {
  let shown = start;
  const listeners = new Set<() => void>();
  const scale = {
    getVisibleLogicalRange: () => shown,
    setVisibleLogicalRange: (range: LogicalRange) =>
      requestAnimationFrame(() => {
        shown = range;
        for (const listener of listeners) listener();
      }),
    subscribeVisibleLogicalRangeChange: (listener: () => void) => listeners.add(listener),
    unsubscribeVisibleLogicalRangeChange: (listener: () => void) => listeners.delete(listener),
  };
  return { timeScale: () => scale } as unknown as IChartApi;
}

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
});
afterEach(() => vi.unstubAllGlobals());

test('a range counts as soon as it is set, and the last one set wins', () => {
  const chart = fakeChart({ from: 0, to: 10 });
  showRange(chart, { from: 1, to: 2 });
  showRange(chart, { from: 3, to: 4 });
  expect(currentRange(chart)).toEqual({ from: 3, to: 4 });
  frame();
  expect(currentRange(chart)).toEqual({ from: 3, to: 4 });
});

test('a listener hears of a range once the chart shows it, until it stops listening', () => {
  const chart = fakeChart({ from: 0, to: 10 });
  const heard: (LogicalRange | null)[] = [];
  const stop = watchRange(chart, () => heard.push(chart.timeScale().getVisibleLogicalRange()));
  showRange(chart, { from: 1, to: 2 });
  expect(heard).toEqual([]);
  frame();
  expect(heard).toEqual([{ from: 1, to: 2 }]);
  stop();
  showRange(chart, { from: 5, to: 6 });
  frame();
  expect(heard).toHaveLength(1);
});

test('linking takes over a range that is not applied yet, and leaves the main chart alone', () => {
  // The main chart has just gone from weeks to days; it still answers with its week slots.
  const days = calendarAxis('2025-11-11', '2026-12-15', 'line');
  const main = fakeChart({ from: 40, to: 54 });
  const drawdown = fakeChart({ from: 0, to: 399 });
  showRange(main, { from: 283, to: 388 });
  linkCharts({ chart: main, axis: days }, { chart: drawdown, axis: days });
  for (let i = 0; i < 4; i += 1) frame();
  expect(currentRange(main)).toEqual({ from: 283, to: 388 });
  expect(currentRange(drawdown)).toEqual({ from: 283, to: 388 });
});
