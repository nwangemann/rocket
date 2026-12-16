import {
  BaselineSeries,
  ColorType,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import { fillSlots, type CalendarAxis } from './calendarAxis.ts';
import { drawdownLine } from './chartData.ts';
import {
  CHART_COLORS,
  CROSSHAIR_OPTIONS,
  PRICE_SCALE_WIDTH,
  TIME_SCALE_OPTIONS,
} from './chartTheme.ts';
import { drawdownTarget, type Hover } from './crosshair.ts';

type Props = {
  points: readonly DailyPoint[];
  /** One slot for every day, in every chart mode. */
  axis: CalendarAxis;
  onChart?: (chart: IChartApi | null) => void;
  hover: Hover | null;
  onHover: (hover: Hover | null) => void;
  /** A click on a point or a candle: the day under it. */
  onPick?: (date: string) => void;
};

export const DRAWDOWN_HEIGHT = 170;

/** Distance below the running peak, as an area under zero. The link to the main chart sets its view. */
export function DrawdownChart({ points, axis, onChart, hover, onHover, onPick }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<'Baseline'> | null>(null);
  const byDate = useRef<Map<string, number>>(new Map());
  const latest = useRef(points);
  const applying = useRef(false);
  const shown = useRef(false);
  const report = useRef(onChart);
  const hoverOut = useRef(onHover);
  const pickOut = useRef(onPick);
  useEffect(() => {
    report.current = onChart;
    hoverOut.current = onHover;
    pickOut.current = onPick;
    latest.current = points;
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
      timeScale: TIME_SCALE_OPTIONS,
      crosshair: CROSSHAIR_OPTIONS,
    });
    chartRef.current = chart;
    report.current?.(chart);
    const read = (param: MouseEventParams<Time>) =>
      typeof param.time === 'string' && param.point
        ? drawdownTarget(latest.current, byDate.current, param.time)
        : null;
    const onMove = (param: MouseEventParams<Time>) => {
      if (applying.current) return;
      const at = read(param);
      const x = at ? chart.timeScale().timeToCoordinate(at.time) : null;
      // Over an empty day the crosshair goes to the point that is read.
      if (at && at.time !== param.time && seriesRef.current)
        chart.setCrosshairPosition(at.price, at.time, seriesRef.current);
      if (!at || x === null) hoverOut.current(null);
      else
        hoverOut.current({
          date: at.time,
          source: 'drawdown',
          x,
          width: element.clientWidth,
          y: null,
          height: 0,
          trendRight: 0,
          trendLeft: 0,
        });
    };
    chart.subscribeCrosshairMove(onMove);
    const onClick = (param: MouseEventParams<Time>) => {
      const at = read(param);
      if (at) pickOut.current?.(at.time);
    };
    chart.subscribeClick(onClick);
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.unsubscribeClick(onClick);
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
    const line = drawdownLine(points);
    series.setData(fillSlots(axis, line));
    seriesRef.current = series;
    byDate.current = new Map(line.map((p) => [p.time, p.value]));
    return () => {
      seriesRef.current = null;
      if (chartRef.current === chart) chart.removeSeries(series);
    };
  }, [points, axis]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || hover?.source === 'drawdown') return;
    applying.current = true;
    try {
      const target = hover ? drawdownTarget(points, byDate.current, hover.date) : null;
      if (target) {
        chart.setCrosshairPosition(target.price, target.time, series);
        shown.current = true;
      } else if (shown.current) {
        chart.clearCrosshairPosition();
        shown.current = false;
      }
    } finally {
      applying.current = false;
    }
  }, [hover, points]);

  return (
    <div
      ref={container}
      className="chart"
      style={{ height: DRAWDOWN_HEIGHT }}
      role="figure"
      aria-label="Drawdown chart: how far the rating is below its highest point so far."
    />
  );
}
