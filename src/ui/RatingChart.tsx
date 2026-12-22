import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesType,
  type Time,
} from 'lightweight-charts';
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react';
import type { RankEvent } from '../core/analytics/types.ts';
import { tierName } from '../core/tracker/constants.ts';
import { playlistFloors } from '../core/analytics/seasonFloors.ts';
import type { BandDays } from '../core/analytics/timeAtRating.ts';
import type { DailyPoint, Standing } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import {
  bandLines,
  candleData,
  type CandleBar,
  chartSummary,
  floorSteps,
  maLine,
  ratingLine,
  seasonCandleMarkers,
  seasonChartMarkers,
  visibleRange,
  type ChartMarker,
  type ChartMode,
  type AveragePoint,
  type Range,
} from './chartData.ts';
import {
  EventMarks,
  FloorLabels,
  GlowLine,
  JourneyRibbon,
  TimeHistogram,
  SeasonMarks,
} from './chartPrimitives.ts';
import { eventMarks, ribbonItems, tierChangeEvents } from './eventData.ts';
import {
  CHART_COLORS,
  CROSSHAIR_OPTIONS,
  PRICE_SCALE_WIDTH,
  TIME_SCALE_OPTIONS,
  tierColor,
} from './chartTheme.ts';
import { mainTarget, readSlot, type Hover } from './crosshair.ts';
import { currentRange, showRange } from './chartRange.ts';
import { datesToLogical, fillSlots, moveToAxis, type CalendarAxis } from './calendarAxis.ts';

type Props = {
  playlistName: string;
  playlistId: number;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
  /** The latest rank and its points to the next division; null when not known. */
  standing: Standing | null;
  range: Range | null;
  mode: ChartMode;
  /** The slots of the time axis, in the unit of the mode. */
  axis: CalendarAxis;
  showMa7: boolean;
  showMa30: boolean;
  showBands: boolean;
  showFloors: boolean;
  showEvents: boolean;
  /** Days per 10-point band over the days shown, drawn from the right edge; null draws none. */
  histogram: readonly BandDays[] | null;
  events: readonly RankEvent[];
  /** Called with the chart once it exists, and with null when it is removed. */
  onChart?: (chart: IChartApi | null) => void;
  /** Lets the panel ask where on the chart a day's rating is drawn. */
  handle?: Ref<RatingChartHandle>;
  /** The day under the shared crosshair; set from the other chart, drawn here. */
  hover: Hover | null;
  onHover: (hover: Hover | null) => void;
  /** A click on a point or a candle: the day under it. */
  onPick?: (date: string) => void;
};

export type RatingChartHandle = { place: (date: string) => { y: number | null; height: number } };

export const CHART_HEIGHT = 420;

const WHOLE = { type: 'price', precision: 0, minMove: 1 } as const;

/**
 * One chart instance for the life of the component. The series are rebuilt when the data, the
 * mode or a toggle changes, and the view is set from the range; the chart is removed on unmount.
 */
export function RatingChart({
  playlistId,
  playlistName,
  points,
  seasonMarkers,
  standing,
  range,
  mode,
  axis,
  showMa7,
  showMa30,
  showBands,
  showFloors,
  showEvents,
  histogram: bandsShown,
  events,
  onChart,
  handle,
  hover,
  onHover,
  onPick,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType>[]>([]);
  const barsRef = useRef<CandleBar[]>([]);
  const mainRef = useRef<ISeriesApi<SeriesType> | null>(null);
  const histogramRef = useRef<TimeHistogram | null>(null);
  const axisRef = useRef(axis);
  const applying = useRef(false);
  const shown = useRef(false);
  const latest = useRef({ points, mode, histogram: bandsShown });
  const report = useRef(onChart);
  const hoverOut = useRef(onHover);
  const pickOut = useRef(onPick);
  useEffect(() => {
    report.current = onChart;
    hoverOut.current = onHover;
    pickOut.current = onPick;
    latest.current = { points, mode, histogram: bandsShown };
  });
  useImperativeHandle(handle, () => ({
    place: (date) => {
      const series = mainRef.current;
      const target = mainTarget(latest.current.points, barsRef.current, latest.current.mode, date);
      const y = series && target ? series.priceToCoordinate(target.price) : null;
      return { y, height: chartRef.current?.paneSize().height ?? CHART_HEIGHT };
    },
  }));

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const chart = createChart(element, {
      autoSize: true,
      height: CHART_HEIGHT,
      layout: {
        background: { type: ColorType.Solid, color: CHART_COLORS.panel },
        textColor: CHART_COLORS.text,
        attributionLogo: true,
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
    // The mouse over this chart sets the shared day; a crosshair set from the other chart is
    // not reported back.
    const read = (param: MouseEventParams<Time>) =>
      typeof param.time === 'string' && param.point
        ? readSlot(latest.current.points, barsRef.current, latest.current.mode, param.time)
        : null;
    const onMove = (param: MouseEventParams<Time>) => {
      if (applying.current) return;
      const at = read(param);
      const x = at ? chart.timeScale().timeToCoordinate(at.time) : null;
      // Over an empty slot the crosshair goes to the point that is read.
      if (at && at.time !== param.time && mainRef.current)
        chart.setCrosshairPosition(at.price, at.time, mainRef.current);
      if (!at || x === null) hoverOut.current(null);
      else
        hoverOut.current({
          date: at.date,
          source: 'main',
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
      if (at) pickOut.current?.(at.date);
    };
    chart.subscribeClick(onClick);
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.unsubscribeClick(onClick);
      chartRef.current = null;
      mainRef.current = null;
      seriesRef.current = [];
      report.current?.(null);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const created: ISeriesApi<SeriesType>[] = [];
    // The view is kept in days, not in slots, which move when the axis changes.
    const kept = currentRange(chart);
    const keptAxis = axisRef.current;
    axisRef.current = axis;

    let main: ISeriesApi<'Area'> | ISeriesApi<'Candlestick'>;
    let markers: ChartMarker[];
    let candleTops: { time: string; top: number }[] = [];
    if (mode === 'line') {
      main = chart.addSeries(AreaSeries, {
        lineColor: CHART_COLORS.line,
        topColor: CHART_COLORS.areaTop,
        bottomColor: CHART_COLORS.areaBottom,
        lineWidth: 2,
        priceLineVisible: false,
        priceFormat: WHOLE,
        crosshairMarkerRadius: 5,
        crosshairMarkerBorderColor: CHART_COLORS.panel,
        crosshairMarkerBackgroundColor: CHART_COLORS.line,
      });
      const line = ratingLine(points);
      main.setData(fillSlots(axis, line));
      main.attachPrimitive(new GlowLine(line));
      markers = seasonChartMarkers(seasonMarkers, points);
      chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.1, bottom: 0.1 } });
    } else {
      const { bars, activity } = candleData(points, mode);
      main = chart.addSeries(CandlestickSeries, {
        upColor: CHART_COLORS.up,
        downColor: CHART_COLORS.down,
        borderUpColor: CHART_COLORS.up,
        borderDownColor: CHART_COLORS.down,
        wickUpColor: CHART_COLORS.up,
        wickDownColor: CHART_COLORS.down,
        priceLineVisible: false,
        priceFormat: WHOLE,
      });
      main.setData(fillSlots(axis, bars));
      markers = seasonCandleMarkers(seasonMarkers, bars);
      candleTops = bars.map((b) => ({ time: b.time, top: b.high }));
      // The histogram of active days sits in the bottom fifth, on a scale of its own.
      const histogram = chart.addSeries(HistogramSeries, {
        color: CHART_COLORS.activity,
        priceScaleId: 'activity',
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: { type: 'volume' },
        title: 'Active days',
      });
      histogram.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0.05 } });
      histogram.setData(activity);
      created.push(histogram);
      chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.1, bottom: 0.22 } });
    }
    created.push(main);
    mainRef.current = main;
    barsRef.current = mode === 'line' ? [] : candleData(points, mode).bars;

    if (showMa7) created.push(overlay(chart, maLine(points, 7, mode), CHART_COLORS.ma7, 'MA 7'));
    if (showMa30)
      created.push(overlay(chart, maLine(points, 30, mode), CHART_COLORS.ma30, 'MA 30'));
    if (showBands) {
      const bands = bandLines(points, mode);
      created.push(overlay(chart, bands.upper, CHART_COLORS.band, 'Upper band', true));
      created.push(overlay(chart, bands.mean, CHART_COLORS.band, 'Band mean', false));
      created.push(overlay(chart, bands.lower, CHART_COLORS.band, 'Lower band', true));
    }

    const rankMarks = showEvents ? eventMarks(tierChangeEvents(events, points), points, mode) : [];
    const seasonTimes = markers.map((m) => m.time);

    if (showFloors) {
      // Each season has its own floors: a line runs over its season only.
      const times =
        mode === 'line' ? points.map((p) => p.date) : barsRef.current.map((b) => b.time);
      const steps = floorSteps(
        playlistFloors(playlistId, points, seasonMarkers, standing).seasons,
        times,
        mode,
      );
      main.attachPrimitive(
        new FloorLabels(
          steps.map(({ time, floors }) => ({
            time,
            labels: floors.map((floor) => ({
              price: floor.rating,
              text: tierName(floor.tierId),
              color: tierColor(floor.tierId),
            })),
          })),
          { marks: rankMarks, avoid: seasonTimes },
        ),
      );
    }

    const timeAtRating = new TimeHistogram();
    main.attachPrimitive(timeAtRating);
    timeAtRating.show(latest.current.histogram ?? []);
    histogramRef.current = timeAtRating;
    main.attachPrimitive(new JourneyRibbon(ribbonItems(points, mode)));
    if (showEvents) main.attachPrimitive(new EventMarks(rankMarks, seasonTimes));
    const tops = new Map(
      (mode === 'line' ? points.map((p) => ({ time: p.date, top: p.rating })) : candleTops).map(
        (t) => [t.time, t.top],
      ),
    );
    main.attachPrimitive(
      new SeasonMarks(
        markers.flatMap(({ time, text }) => {
          const price = tops.get(time);
          return price === undefined ? [] : [{ time, text, price }];
        }),
      ),
    );

    // The old series go only after the new ones exist: a chart left with no series forgets its view.
    for (const old of seriesRef.current) chart.removeSeries(old);
    seriesRef.current = created;
    if (kept) showRange(chart, moveToAxis(keptAxis, axis, kept));
  }, [
    points,
    playlistId,
    seasonMarkers,
    standing,
    mode,
    axis,
    showMa7,
    showMa30,
    showBands,
    showFloors,
    showEvents,
    events,
  ]);

  // The histogram follows the days shown without rebuilding the series.
  useEffect(() => {
    histogramRef.current?.show(bandsShown ?? []);
  }, [bandsShown]);

  // Draw the crosshair the other chart is reporting, and take it away when that stops.
  useEffect(() => {
    const chart = chartRef.current;
    const series = mainRef.current;
    if (!chart || !series || hover?.source === 'main') return;
    applying.current = true;
    try {
      const target = hover ? mainTarget(points, barsRef.current, mode, hover.date) : null;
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
  }, [hover, points, mode]);

  useEffect(() => {
    const chart = chartRef.current;
    const view = visibleRange(points, range);
    if (chart && view) showRange(chart, datesToLogical(axis, view.from, view.to));
  }, [points, range, axis]);

  return (
    <div
      ref={container}
      className="chart"
      style={{ height: CHART_HEIGHT }}
      role="figure"
      aria-label={chartSummary(playlistName, points)}
    />
  );
}

/** A thin line over the main series. Dotted for the outer bands. The step after a gap is not drawn. */
function overlay(
  chart: IChartApi,
  data: AveragePoint[],
  color: string,
  title: string,
  dotted = false,
): ISeriesApi<'Line'> {
  const series = chart.addSeries(LineSeries, {
    color,
    lineWidth: 1,
    lineStyle: dotted ? LineStyle.Dotted : LineStyle.Solid,
    priceLineVisible: false,
    priceFormat: WHOLE,
    lastValueVisible: false,
    crosshairMarkerVisible: false,
    title,
  });
  series.setData(
    data.map(({ time, value, gap }) =>
      gap ? { time, value, color: 'transparent' } : { time, value },
    ),
  );
  return series;
}
