import type { IChartApi } from 'lightweight-charts';

/**
 * Makes two charts show the same time range: panning or zooming either one moves the other.
 * Returns a function that undoes it.
 */
export function linkCharts(a: IChartApi, b: IChartApi): () => void {
  let copying = false;

  const follow = (from: IChartApi, to: IChartApi) => () => {
    if (copying) return;
    const range = from.timeScale().getVisibleRange();
    if (!range) return;
    copying = true;
    try {
      to.timeScale().setVisibleRange(range);
    } finally {
      copying = false;
    }
  };

  const aToB = follow(a, b);
  const bToA = follow(b, a);
  a.timeScale().subscribeVisibleTimeRangeChange(aToB);
  b.timeScale().subscribeVisibleTimeRangeChange(bToA);
  aToB();
  return () => {
    a.timeScale().unsubscribeVisibleTimeRangeChange(aToB);
    b.timeScale().unsubscribeVisibleTimeRangeChange(bToA);
  };
}
