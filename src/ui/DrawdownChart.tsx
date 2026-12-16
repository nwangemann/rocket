import { BaselineSeries, ColorType, createChart, type IChartApi } from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import { drawdownLine, visibleRange, type Range } from './chartData.ts';
import { CHART_COLORS, PRICE_SCALE_WIDTH } from './chartTheme.ts';

type Props = {
  points: readonly DailyPoint[];
  range: Range;
  onChart?: (chart: IChartApi | null) => void;
};

export const DRAWDOWN_HEIGHT = 170;

/** Distance below the running peak, as an area under zero. Its time axis is linked to the main chart. */
export function DrawdownChart({ points, range, onChart }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const report = useRef(onChart);
  useEffect(() => {
    report.current = onChart;
  });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const chart = createChart(element, {
      autoSize: true,
      height: DRAWDOWN_HEIGHT,
      layout: {
        background: { type: ColorType.Solid, color: CHART_COLORS.panel },
        textColor: CHART_COLORS.text,
        // The main chart carries the library's attribution logo for the page.
        attributionLogo: false,
      },
      grid: {
        vertLines: { color: CHART_COLORS.grid },
        horzLines: { color: CHART_COLORS.grid },
      },
      rightPriceScale: { borderColor: CHART_COLORS.border, minimumWidth: PRICE_SCALE_WIDTH },
      timeScale: { borderColor: CHART_COLORS.border },
    });
    chartRef.current = chart;
    report.current?.(chart);
    return () => {
      chartRef.current = null;
      report.current?.(null);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const series = chart.addSeries(BaselineSeries, {
      baseValue: { type: 'price', price: 0 },
      topLineColor: CHART_COLORS.down,
      bottomLineColor: CHART_COLORS.down,
      topFillColor1: 'rgba(255, 138, 31, 0.05)',
      topFillColor2: 'rgba(255, 138, 31, 0.05)',
      bottomFillColor1: 'rgba(255, 138, 31, 0.28)',
      bottomFillColor2: 'rgba(255, 138, 31, 0.03)',
      lineWidth: 1,
      priceLineVisible: false,
      priceFormat: { type: 'price', precision: 0, minMove: 1 },
      lastValueVisible: false,
    });
    series.setData(drawdownLine(points));
    return () => {
      if (chartRef.current === chart) chart.removeSeries(series);
    };
  }, [points]);

  useEffect(() => {
    const chart = chartRef.current;
    const view = visibleRange(points, range);
    if (chart && view) chart.timeScale().setVisibleRange({ from: view.from, to: view.to });
  }, [points, range]);

  return (
    <div
      ref={container}
      className="chart"
      style={{ height: DRAWDOWN_HEIGHT }}
      role="img"
      aria-label="Drawdown chart: how far the rating is below its highest point so far."
    />
  );
}
