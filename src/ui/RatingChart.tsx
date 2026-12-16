import {
  ColorType,
  LineSeries,
  LineStyle,
  createChart,
  createSeriesMarkers,
  type IChartApi,
  type ISeriesApi,
} from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { tierFloors } from '../core/analytics/tierFloors.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import type { SeasonMarker } from '../core/api/types.ts';
import {
  chartSummary,
  floorLabel,
  maLine,
  ratingLine,
  seasonChartMarkers,
  visibleRange,
  type Range,
} from './chartData.ts';
import { CHART_COLORS } from './chartTheme.ts';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  seasonMarkers: readonly SeasonMarker[];
  range: Range;
  showMa7: boolean;
  showMa30: boolean;
  showFloors: boolean;
};

export const CHART_HEIGHT = 420;

const WHOLE = { type: 'price', precision: 0, minMove: 1 } as const;

/**
 * One chart instance for the life of the component. The series are rebuilt when the data or a
 * toggle changes, and the view is set from the range; the chart is removed on unmount.
 */
export function RatingChart({
  playlistName,
  points,
  seasonMarkers,
  range,
  showMa7,
  showMa30,
  showFloors,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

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
      rightPriceScale: { borderColor: CHART_COLORS.grid },
      timeScale: { borderColor: CHART_COLORS.grid },
    });
    chartRef.current = chart;
    return () => {
      chartRef.current = null;
      chart.remove();
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const created: ISeriesApi<'Line'>[] = [];

    const main = chart.addSeries(LineSeries, {
      color: CHART_COLORS.line,
      lineWidth: 2,
      priceLineVisible: false,
      priceFormat: WHOLE,
      title: 'Rating',
    });
    main.setData(ratingLine(points));
    created.push(main);

    if (showMa7) created.push(movingAverage(chart, points, 7, CHART_COLORS.ma7));
    if (showMa30) created.push(movingAverage(chart, points, 30, CHART_COLORS.ma30));

    if (showFloors)
      for (const floor of tierFloors(points))
        main.createPriceLine({
          price: floor.rating,
          color: CHART_COLORS.floor,
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          axisLabelVisible: true,
          axisLabelColor: CHART_COLORS.floor,
          axisLabelTextColor: '#0b1020',
          title: floorLabel(floor),
        });

    createSeriesMarkers(
      main,
      seasonChartMarkers(seasonMarkers, points).map(({ time, text }) => ({
        time,
        text,
        position: 'aboveBar' as const,
        shape: 'arrowDown' as const,
        color: CHART_COLORS.marker,
      })),
    );

    return () => {
      // The chart may already be gone: on unmount its own clean-up runs first.
      if (chartRef.current === chart) for (const series of created) chart.removeSeries(series);
    };
  }, [points, seasonMarkers, showMa7, showMa30, showFloors]);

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

function movingAverage(
  chart: IChartApi,
  points: readonly DailyPoint[],
  n: number,
  color: string,
): ISeriesApi<'Line'> {
  const series = chart.addSeries(LineSeries, {
    color,
    lineWidth: 1,
    priceLineVisible: false,
    priceFormat: WHOLE,
    lastValueVisible: false,
    crosshairMarkerVisible: false,
    title: `MA ${n}`,
  });
  series.setData(maLine(points, n));
  return series;
}
