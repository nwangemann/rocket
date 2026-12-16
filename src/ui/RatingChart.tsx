import {
  CandlestickSeries,
  ColorType,
  HistogramSeries,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
  type SeriesType,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { tierName } from '../core/tracker/constants.ts';
import { tierFloors } from '../core/analytics/tierFloors.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import {
  bandLines,
  candleData,
  chartSummary,
  maLine,
  ratingLine,
  seasonCandleMarkers,
  seasonChartMarkers,
  visibleRange,
  type ChartMarker,
  type ChartMode,
  type LinePoint,
  type Range,
} from './chartData.ts';
import { FloorLabels } from './chartPrimitives.ts';
import { CHART_COLORS, PRICE_SCALE_WIDTH, tierColor } from './chartTheme.ts';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
  range: Range;
  mode: ChartMode;
  showMa7: boolean;
  showMa30: boolean;
  showBands: boolean;
  showFloors: boolean;
  /** Called with the chart once it exists, and with null when it is removed. */
  onChart?: (chart: IChartApi | null) => void;
};

export const CHART_HEIGHT = 420;

const WHOLE = { type: 'price', precision: 0, minMove: 1 } as const;

/**
 * One chart instance for the life of the component. The series are rebuilt when the data, the
 * mode or a toggle changes, and the view is set from the range; the chart is removed on unmount.
 */
export function RatingChart({
  playlistName,
  points,
  seasonMarkers,
  range,
  mode,
  showMa7,
  showMa30,
  showBands,
  showFloors,
  onChart,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<SeriesType>[]>([]);
  const report = useRef(onChart);
  useEffect(() => {
    report.current = onChart;
  });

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
      timeScale: { borderColor: CHART_COLORS.border },
    });
    chartRef.current = chart;
    report.current?.(chart);
    return () => {
      chartRef.current = null;
      seriesRef.current = [];
      report.current?.(null);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const created: ISeriesApi<SeriesType>[] = [];
    // The view is kept in time, not in bar positions, which move when the series change.
    const kept = chart.timeScale().getVisibleRange();

    let main: ISeriesApi<'Line'> | ISeriesApi<'Candlestick'>;
    let markers: ChartMarker[];
    if (mode === 'line') {
      main = chart.addSeries(LineSeries, {
        color: CHART_COLORS.line,
        lineWidth: 2,
        priceLineVisible: false,
        priceFormat: WHOLE,
      });
      main.setData(ratingLine(points));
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
      main.setData(bars);
      markers = seasonCandleMarkers(seasonMarkers, bars);
      // The histogram of active days sits in the bottom fifth, on a scale of its own.
      const histogram = chart.addSeries(HistogramSeries, {
        color: CHART_COLORS.activity,
        priceScaleId: 'activity',
        priceLineVisible: false,
        lastValueVisible: false,
        priceFormat: { type: 'volume' },
        title: 'Active days',
      });
      histogram.priceScale().applyOptions({ scaleMargins: { top: 0.82, bottom: 0 } });
      histogram.setData(activity);
      created.push(histogram);
      chart.priceScale('right').applyOptions({ scaleMargins: { top: 0.1, bottom: 0.22 } });
    }
    created.push(main);

    if (showMa7) created.push(overlay(chart, maLine(points, 7), CHART_COLORS.ma7, 'MA 7'));
    if (showMa30) created.push(overlay(chart, maLine(points, 30), CHART_COLORS.ma30, 'MA 30'));
    if (showBands) {
      const bands = bandLines(points);
      created.push(overlay(chart, bands.upper, CHART_COLORS.band, 'Upper band', true));
      created.push(overlay(chart, bands.mean, CHART_COLORS.band, 'Band mean', false));
      created.push(overlay(chart, bands.lower, CHART_COLORS.band, 'Lower band', true));
    }

    if (showFloors) {
      const floors = tierFloors(points);
      for (const floor of floors)
        main.createPriceLine({
          price: floor.rating,
          color: tierColor(floor.tierId),
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          // Off the price axis, where it collided with the ticks.
          axisLabelVisible: false,
        });
      main.attachPrimitive(
        new FloorLabels(
          floors.map((floor) => ({
            price: floor.rating,
            text: tierName(floor.tierId),
            color: tierColor(floor.tierId),
          })),
        ),
      );
    }

    createSeriesMarkers(
      main,
      markers.map(({ time, text }) => ({
        time,
        text,
        position: 'aboveBar' as const,
        shape: 'arrowDown' as const,
        color: CHART_COLORS.marker,
      })),
    );

    // The old series go only after the new ones exist: a chart left with no series forgets its view.
    for (const old of seriesRef.current) chart.removeSeries(old);
    seriesRef.current = created;
    if (kept) chart.timeScale().setVisibleRange(kept);
  }, [points, seasonMarkers, mode, showMa7, showMa30, showBands, showFloors]);

  useEffect(() => {
    const chart = chartRef.current;
    const view = visibleRange(points, range);
    if (chart && view) chart.timeScale().setVisibleRange({ from: view.from, to: view.to });
  }, [points, range]);

  return (
    <div
      ref={container}
      className="chart"
      style={{ height: CHART_HEIGHT }}
      role="img"
      aria-label={chartSummary(playlistName, points)}
    />
  );
}

/** A thin line over the main series. Dotted for the outer bands. */
function overlay(
  chart: IChartApi,
  data: LinePoint[],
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
  series.setData(data);
  return series;
}
