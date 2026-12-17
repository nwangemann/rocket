import {
  BaselineSeries,
  ColorType,
  createChart,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import { fillSlots, type CalendarAxis } from './calendarAxis.ts';
import { INDICATORS, indicatorLine, type Indicator, type LinePoint } from './chartData.ts';
import type { DayResult, SeasonMarker } from '../core/api/types.ts';
import {
  CHART_COLORS,
  CROSSHAIR_OPTIONS,
  PRICE_SCALE_WIDTH,
  TIME_SCALE_OPTIONS,
} from './chartTheme.ts';
import { indicatorTarget, type Hover } from './crosshair.ts';

type Props = {
  indicator: Indicator;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
  /** Wins and losses per sync point, for the win rate. */
  results: readonly DayResult[];
  /** One slot for every day, in every chart mode. */
  axis: CalendarAxis;
  onChart?: (chart: IChartApi | null) => void;
  hover: Hover | null;
  onHover: (hover: Hover | null) => void;
  /** A click on a point or a candle: the day under it. */
  onPick?: (date: string) => void;
};

export const INDICATOR_HEIGHT = 170;

const WHOLE = { type: 'price', precision: 0, minMove: 1 } as const;
const COMMON = { priceLineVisible: false, lastValueVisible: false } as const;

/** Adds the indicator's series, with one slot for every day. */
function addIndicator(
  chart: IChartApi,
  id: Indicator,
  line: readonly LinePoint[],
  axis: CalendarAxis,
): ISeriesApi<SeriesType> {
  if (id === 'drawdown') {
    const series = chart.addSeries(BaselineSeries, {
      ...COMMON,
      baseValue: { type: 'price', price: 0 },
      topLineColor: CHART_COLORS.down,
      bottomLineColor: CHART_COLORS.down,
      topFillColor1: 'rgba(255, 138, 31, 0.05)',
      topFillColor2: 'rgba(255, 138, 31, 0.05)',
      bottomFillColor1: 'rgba(255, 138, 31, 0.28)',
      bottomFillColor2: 'rgba(255, 138, 31, 0.03)',
      lineWidth: 1,
      priceFormat: WHOLE,
    });
    series.setData(fillSlots(axis, line));
    return series;
  }
  if (id === 'percentile' || id === 'winrate') {
    const series = chart.addSeries(LineSeries, {
      ...COMMON,
      color: CHART_COLORS.line,
      lineWidth: 2,
      // A single value has no line to be seen on.
      pointMarkersVisible: line.length === 1,
      priceFormat: id === 'winrate' ? WHOLE : { type: 'price', precision: 1, minMove: 0.1 },
    });
    series.setData(fillSlots(axis, line));
    // Even: half the matches won, as a faint guide.
    if (id === 'winrate' && line.length > 0)
      series.createPriceLine({
        price: 50,
        color: CHART_COLORS.crosshair,
        lineWidth: 1,
        lineStyle: LineStyle.Dotted,
        axisLabelVisible: false,
      });
    return series;
  }
  const series = chart.addSeries(HistogramSeries, { ...COMMON, priceFormat: WHOLE });
  const color = (value: number) =>
    id === 'matches' ? CHART_COLORS.line : value < 0 ? CHART_COLORS.down : CHART_COLORS.up;
  series.setData(
    fillSlots(
      axis,
      line.map((p) => ({ ...p, color: color(p.value) })),
    ),
  );
  return series;
}

/** The chart under the rating chart: one of the indicators. The link to the main chart sets its view. */
export function IndicatorChart({
  indicator,
  points,
  seasonMarkers,
  results,
  axis,
  onChart,
  hover,
  onHover,
  onPick,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const line = useMemo(
    () => indicatorLine(indicator, points, seasonMarkers, results),
    [indicator, points, seasonMarkers, results],
  );
  const latest = useRef(line);
  const applying = useRef(false);
  const shown = useRef(false);
  const report = useRef(onChart);
  const hoverOut = useRef(onHover);
  const pickOut = useRef(onPick);
  useEffect(() => {
    report.current = onChart;
    hoverOut.current = onHover;
    pickOut.current = onPick;
    latest.current = line;
  });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const chart = createChart(element, {
      autoSize: true,
      height: INDICATOR_HEIGHT,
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
        ? indicatorTarget(latest.current, param.time)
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
          source: 'indicator',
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
      seriesRef.current = null;
      report.current?.(null);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    // The new series is added before the old one goes, so the days in view stay put.
    const old = seriesRef.current;
    seriesRef.current = addIndicator(chart, indicator, line, axis);
    if (old) chart.removeSeries(old);
  }, [indicator, line, axis]);

  useEffect(() => {
    const chart = chartRef.current;
    const series = seriesRef.current;
    if (!chart || !series || hover?.source === 'indicator') return;
    applying.current = true;
    try {
      const target = hover ? indicatorTarget(line, hover.date) : null;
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
  }, [hover, line]);

  const { label, summary } = INDICATORS.find((i) => i.id === indicator) ?? INDICATORS[0]!;
  return (
    <div className="indicator">
      <div
        ref={container}
        className="chart"
        style={{ height: INDICATOR_HEIGHT }}
        role="figure"
        aria-label={`${label} chart: ${summary}.${line.length === 0 ? ' Needs syncs.' : ''}`}
      />
      {line.length === 0 ? (
        <p className="indicator-empty" aria-hidden="true">
          Needs syncs
        </p>
      ) : null}
    </div>
  );
}
