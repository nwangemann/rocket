import type { IChartApi } from 'lightweight-charts';
import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { daysBetween } from '../core/analytics/dates.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import { logicalToWindow, windowToLogical, type CalendarAxis } from './calendarAxis.ts';
import { currentRange, showRange, watchRange } from './chartRange.ts';
import { PRICE_SCALE_WIDTH } from './chartTheme.ts';
import { dayText } from './crosshair.ts';
import {
  dayToX,
  moveWindow,
  resizeWindow,
  toWindow,
  windowDates,
  windowForKey,
  xToDay,
  type DayWindow,
} from './navigatorLogic.ts';

type Props = {
  /** The main chart, whose visible time range the navigator shows and sets. */
  chart: IChartApi | null;
  /** That chart's time axis. */
  axis: CalendarAxis;
  points: readonly DailyPoint[];
  /** Called when the person moves or resizes the window, so the range buttons let go. */
  onChange: () => void;
};

const HEIGHT = 56;
type Drag = { mode: 'move' | 'start' | 'end'; x: number; win: DayWindow };

/**
 * An overview strip of the whole series with a window that is the main chart's visible range.
 * Drag the window to slide it, drag an edge to resize it, click the strip to centre the window
 * there. Focus the window and use the arrow keys to slide it, shift and an arrow to resize it,
 * Home and End to jump. It is an HTML strip rather than a second chart so it can sit exactly
 * under the plot.
 */
export function Navigator({ chart, axis, points, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [width, setWidth] = useState(0);
  const [win, setWin] = useState<DayWindow | null>(null);
  const hintId = useId();

  const first = points[0]?.date ?? '';
  const last = points.at(-1)?.date ?? '';
  const total = first && last ? daysBetween(first, last) : 0;

  // Compare mode's axis can start before this playlist does.
  const offset = first ? daysBetween(axis.first, first) : 0;

  useEffect(() => {
    const element = track.current;
    if (!element) return;
    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    setWidth(element.clientWidth);
    return () => observer.disconnect();
  }, []);

  // The window follows the chart's visible range, whoever changed it (range buttons, panning).
  useEffect(() => {
    if (!chart) return;
    const read = () => {
      const next = drag.current ? null : windowOf(chart, axis, offset, total);
      if (next) setWin(next);
    };
    read();
    return watchRange(chart, read);
  }, [chart, axis, offset, total]);

  const shape = miniChart(points, first, total);

  function apply(next: DayWindow) {
    setWin(next);
    if (chart)
      showRange(
        chart,
        windowToLogical(axis, { start: next.start + offset, end: next.end + offset }),
      );
    onChange();
  }

  function begin(mode: Drag['mode']) {
    return (event: PointerEvent<HTMLElement>) => {
      if (!win || event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { mode, x: event.clientX, win };
    };
  }

  function move(event: PointerEvent<HTMLElement>) {
    const state = drag.current;
    if (!state || width <= 0) return;
    const days = ((event.clientX - state.x) / width) * total;
    apply(
      state.mode === 'move'
        ? moveWindow(state.win, days, total)
        : resizeWindow(state.win, state.mode, days, total),
    );
  }

  function end(event: PointerEvent<HTMLElement>) {
    if (drag.current && event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId);
    drag.current = null;
  }

  // A click on the strip outside the window centres the window there.
  function centre(event: PointerEvent<HTMLElement>) {
    if (!win || width <= 0 || event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const day = xToDay(event.clientX - rect.left, total, width);
    const half = (win.end - win.start) / 2;
    apply(moveWindow(win, day - half - win.start, total));
  }

  const left = win ? dayToX(win.start, total, width) : 0;
  const right = win ? dayToX(win.end, total, width) : 0;
  const text = win
    ? `${dayText(windowDates(first, win).from, false)} to ${dayText(windowDates(first, win).to, false)}`
    : '';

  return (
    <div className="navigator" style={{ marginRight: PRICE_SCALE_WIDTH }}>
      <div
        ref={track}
        className="navigator-track"
        style={{ height: HEIGHT }}
        onPointerDown={centre}
      >
        <svg width={width} height={HEIGHT} aria-hidden="true">
          <defs>
            <linearGradient id={`${hintId}-fill`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--blue)" stopOpacity="0.35" />
              <stop offset="1" stopColor="var(--blue)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={shape.area(width, HEIGHT)} fill={`url(#${hintId}-fill)`} />
          <path d={shape.line(width, HEIGHT)} fill="none" stroke="var(--blue)" strokeWidth="1.25" />
        </svg>
        {win ? (
          <>
            <div className="navigator-dim" style={{ left: 0, width: left }} />
            <div className="navigator-dim" style={{ left: right, right: 0 }} />
            <div
              className="navigator-window"
              role="slider"
              tabIndex={0}
              aria-label="Visible range"
              aria-describedby={hintId}
              aria-orientation="horizontal"
              aria-valuemin={0}
              aria-valuemax={Math.round(total - (win.end - win.start))}
              aria-valuenow={Math.round(win.start)}
              aria-valuetext={text}
              style={{ left, width: Math.max(right - left, 8) }}
              onPointerDown={begin('move')}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onKeyDown={(event) => {
                const next = windowForKey(
                  windowOf(chart, axis, offset, total) ?? win,
                  event,
                  total,
                );
                if (!next) return;
                event.preventDefault();
                apply(next);
              }}
            >
              <div
                className="navigator-handle navigator-handle-start"
                onPointerDown={begin('start')}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
              />
              <div
                className="navigator-handle navigator-handle-end"
                onPointerDown={begin('end')}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
              />
            </div>
          </>
        ) : null}
      </div>
      <div className="navigator-labels" aria-hidden="true">
        <span>{first ? dayText(first, false) : ''}</span>
        <span>{text}</span>
        <span>{last ? dayText(last, false) : ''}</span>
      </div>
      <p id={hintId} className="sr-only">
        Arrow keys slide the window, shift with an arrow resizes it, Home and End jump to the start
        and the end.
      </p>
    </div>
  );
}

/** The window of the range the chart shows or is about to show. */
function windowOf(chart: IChartApi | null, axis: CalendarAxis, offset: number, total: number) {
  const range = chart && currentRange(chart);
  if (!range) return null;
  const shown = logicalToWindow(axis, range);
  return toWindow({ start: shown.start - offset, end: shown.end - offset }, total);
}

/** Paths of the whole series, scaled to the strip, by calendar day. */
function miniChart(points: readonly DailyPoint[], first: string, total: number) {
  const ratings = points.map((p) => p.rating);
  const low = Math.min(...ratings);
  const high = Math.max(...ratings);
  const span = Math.max(1, high - low);
  const coords = (width: number, height: number) =>
    points.map((p) => {
      const x = dayToX(daysBetween(first, p.date), total, width);
      const y = 4 + (1 - (p.rating - low) / span) * (height - 10);
      return `${x.toFixed(1)} ${y.toFixed(1)}`;
    });
  return {
    line: (width: number, height: number) => `M${coords(width, height).join(' L')}`,
    area: (width: number, height: number) => {
      const c = coords(width, height);
      const end = c.at(-1)?.split(' ')[0] ?? '0';
      const start = c[0]?.split(' ')[0] ?? '0';
      return `M${c.join(' L')} L${end} ${height} L${start} ${height} Z`;
    },
  };
}
