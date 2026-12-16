import {
  ColorType,
  createChart,
  LineSeries,
  LineStyle,
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type Time,
} from 'lightweight-charts';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CHART_COLORS, CROSSHAIR_OPTIONS, PRICE_SCALE_WIDTH } from './chartTheme.ts';
import { visibleRange, type Range } from './chartData.ts';
import {
  compareColor,
  compareLines,
  compareRows,
  signed,
  type CompareSeries,
} from './compareData.ts';
import { dayText } from './crosshair.ts';
import type { DailyPoint } from '../core/analytics/types.ts';

type Props = {
  series: readonly CompareSeries[];
  /** The selected playlist: the range buttons count back from its last point. */
  reference: readonly DailyPoint[];
  range: Range | null;
  onChart: (chart: IChartApi | null) => void;
};

const HEIGHT = 420;
const GAP = 18;

const SIGNED = {
  type: 'custom',
  minMove: 1,
  formatter: (value: number) => signed(value),
} as const;

/**
 * The main playlists on one chart as change from the start of the visible range: the left edge
 * of the view is zero, so moving or resizing the view re-bases every line.
 */
export function CompareChart({ series, reference, range, onChart }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const lines = useRef(new Map<number, ISeriesApi<'Line'>>());
  const report = useRef(onChart);
  useEffect(() => {
    report.current = onChart;
  });
  const initial = visibleRange(reference, range)?.from ?? reference[0]?.date ?? '';
  const [from, setFrom] = useState(initial);
  const [hover, setHover] = useState<{ date: string; x: number; width: number } | null>(null);

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const chart = createChart(element, {
      autoSize: true,
      height: HEIGHT,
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
      crosshair: CROSSHAIR_OPTIONS,
    });
    chartRef.current = chart;
    const drawn = lines.current;
    report.current(chart);
    const onMove = (param: MouseEventParams<Time>) => {
      const x =
        typeof param.time === 'string' ? chart.timeScale().timeToCoordinate(param.time) : null;
      if (typeof param.time !== 'string' || !param.point || x === null) setHover(null);
      else setHover({ date: param.time, x, width: element.clientWidth });
    };
    // The left edge of the view is the base of every line.
    const onRange = () => {
      const view = chart.timeScale().getVisibleRange();
      if (view && typeof view.from === 'string') setFrom(view.from);
    };
    chart.subscribeCrosshairMove(onMove);
    chart.timeScale().subscribeVisibleTimeRangeChange(onRange);
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.timeScale().unsubscribeVisibleTimeRangeChange(onRange);
      report.current(null);
      drawn.clear();
      chart.remove();
      chartRef.current = null;
    };
  }, []);

  // One line per playlist; the data is re-based whenever the left edge of the view moves.
  const data = useMemo(() => compareLines(series, from), [series, from]);
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const kept = chart.timeScale().getVisibleRange();
    for (const { id, data: points } of data) {
      let line = lines.current.get(id);
      if (!line) {
        line = chart.addSeries(LineSeries, {
          color: compareColor(id),
          lineWidth: 2,
          priceFormat: SIGNED,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerRadius: 4,
        });
        if (lines.current.size === 0)
          line.createPriceLine({
            price: 0,
            color: CHART_COLORS.text,
            lineWidth: 1,
            lineStyle: LineStyle.Dashed,
            axisLabelVisible: false,
          });
        lines.current.set(id, line);
      }
      line.setData(points);
    }
    // Setting data can reset the view on the first fill; the view is kept in time.
    if (kept) chart.timeScale().setVisibleRange(kept);
  }, [data]);

  // Playlists that are no longer drawn lose their line.
  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const wanted = new Set(series.map((s) => s.id));
    for (const [id, line] of lines.current)
      if (!wanted.has(id)) {
        chart.removeSeries(line);
        lines.current.delete(id);
      }
  }, [series]);

  useEffect(() => {
    const chart = chartRef.current;
    const view = visibleRange(reference, range);
    if (chart && view) chart.timeScale().setVisibleRange({ from: view.from, to: view.to });
  }, [reference, range]);

  const rows = hover ? compareRows(series, from, hover.date) : [];
  const right = hover ? hover.x > hover.width / 2 : false;
  const summary = `Change in rating since ${from}: ${series
    .map((s) => {
      const last = compareRows([s], from, s.points.at(-1)?.date ?? from)[0];
      return last ? `${s.name} ${signed(last.change)}` : s.name;
    })
    .join(', ')}.`;

  return (
    <div className="compare-stack">
      <div
        ref={container}
        className="chart"
        style={{ height: HEIGHT }}
        role="figure"
        aria-label={summary}
      />
      {hover && rows.length > 0 ? (
        <div
          className="chart-tooltip compare-tooltip"
          style={right ? { right: hover.width - hover.x + GAP } : { left: hover.x + GAP }}
          aria-hidden="true"
        >
          <div className="tooltip-title">{dayText(hover.date)}</div>
          <ul className="compare-rows">
            {rows.map((row) => (
              <li key={row.id}>
                <span className="swatch" style={{ background: compareColor(row.id) }} />
                <span className="compare-name">{row.name}</span>
                <span className="compare-change">{signed(row.change)}</span>
                <span className="compare-rating">{row.rating}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
