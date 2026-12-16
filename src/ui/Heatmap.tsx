import { useRef, useState, type KeyboardEvent } from 'react';
import type { DailyPoint } from '../core/analytics/types.ts';
import { dayText } from './crosshair.ts';
import type { Opener } from './dayLogic.ts';
import {
  cellKind,
  cellLabel,
  heatmap,
  intensity,
  intensityCap,
  monthLabels,
  moveDate,
  weekdayName,
  type CellKind,
  type HeatCell,
} from './heatmapLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  /** Open the day drawer for a day with a point, and give focus back to the cell on close. */
  onPickDay: (date: string, opener: Opener) => void;
};

// Pointy-top hexagons of radius R in a honeycomb: a row of weekdays, a column per week.
const R = 10;
const W = Math.sqrt(3) * R;
const ROW = 1.5 * R;
const LEFT = 30;
const TOP = 20;

/** The hexagon's outline, centred on (0, 0). */
const HEX =
  Array.from({ length: 6 }, (_, k) => {
    const angle = (Math.PI / 180) * (60 * k - 30);
    return `${(R * 0.92 * Math.cos(angle)).toFixed(2)} ${(R * 0.92 * Math.sin(angle)).toFixed(2)}`;
  }).reduce((path, xy, k) => `${path}${k === 0 ? 'M' : 'L'}${xy} `, '') + 'Z';

function centre(cell: HeatCell): { x: number; y: number } {
  return {
    x: LEFT + cell.col * W + W / 2 + (cell.row % 2 === 1 ? W / 2 : 0),
    y: TOP + cell.row * ROW + R,
  };
}

const KIND_NAMES: Record<CellKind, string> = {
  up: 'up',
  down: 'down',
  flat: 'flat',
  start: 'start',
  none: 'none',
};

/**
 * A calendar of the last 12 months, one hexagonal cell per day, coloured by that day's change
 * (blue up, orange down, stronger for bigger changes; an empty outline when there is no point).
 * One cell is a tab stop; the arrow keys move between days and weeks, Enter or Space opens the
 * day drawer, and a click does the same.
 */
export function Heatmap({ playlistName, points, onPickDay }: Props) {
  const map = heatmap(points);
  const svg = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const [shown, setShown] = useState<HeatCell | null>(null);
  if (!map) return null;

  const cap = intensityCap(map.cells.map((c) => c.change));
  const current = map.cells.some((c) => c.date === active) ? active : map.last;
  const width = LEFT + map.weeks * W + W + 4;
  const height = TOP + 6 * ROW + 2 * R + 4;
  const rows = Array.from({ length: 7 }, (_, row) => map.cells.filter((c) => c.row === row));

  function open(cell: HeatCell, element: Opener) {
    if (cell.point) onPickDay(cell.date, element);
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    const target = event.target as SVGElement;
    const date = target.getAttribute('data-date');
    if (!date) return;
    const cell = map?.cells.find((c) => c.date === date);
    if (!cell || !map) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      open(cell, target as unknown as Opener);
      return;
    }
    const next = moveDate(date, event.key, map.first, map.last);
    if (!next) return;
    event.preventDefault();
    setActive(next);
    svg.current?.querySelector<SVGElement>(`[data-date="${next}"]`)?.focus();
  }

  return (
    <Panel className="heatmap-panel" aria-labelledby="heatmap-title">
      <h2 id="heatmap-title">Calendar</h2>
      <p className="heatmap-note">
        The last 12 months of {playlistName}, one cell a day. Blue is a day the rating went up,
        orange a day it went down; stronger colour means a bigger change since the previous point.
      </p>
      <svg
        ref={svg}
        className="heatmap"
        viewBox={`0 0 ${width} ${height}`}
        role="grid"
        aria-label={`Daily rating change, ${playlistName}, last 12 months`}
        onKeyDown={onKeyDown}
        onPointerLeave={() => setShown(null)}
      >
        {monthLabels(map.cells).map((label) => (
          <text
            key={`${label.col}-${label.text}`}
            className="heat-label"
            x={LEFT + label.col * W + W / 2}
            y={10}
          >
            {label.text}
          </text>
        ))}
        {[0, 2, 4].map((row) => (
          <text key={row} className="heat-label" x={0} y={TOP + row * ROW + R + 3}>
            {weekdayName(row)}
          </text>
        ))}
        {rows.map((cells, row) => (
          <g key={row} role="row">
            {cells.map((cell) => {
              const { x, y } = centre(cell);
              const kind = cellKind(cell);
              const label = cellLabel(cell, dayText(cell.date));
              return (
                <g
                  key={cell.date}
                  role="gridcell"
                  data-date={cell.date}
                  className={`heat-cell heat-${KIND_NAMES[kind]}`}
                  tabIndex={cell.date === current ? 0 : -1}
                  aria-label={label}
                  transform={`translate(${x.toFixed(2)} ${y.toFixed(2)})`}
                  onPointerEnter={() => setShown(cell)}
                  onFocus={() => {
                    setShown(cell);
                    setActive(cell.date);
                  }}
                  onBlur={() => setShown(null)}
                  onClick={(event) => open(cell, event.currentTarget as unknown as Opener)}
                >
                  <path
                    d={HEX}
                    style={
                      cell.change === null
                        ? undefined
                        : { fillOpacity: intensity(cell.change, cap) }
                    }
                  />
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <div className="heatmap-foot">
        <p className="heatmap-readout" aria-hidden="true">
          {shown ? cellLabel(shown, dayText(shown.date)) : 'Point at a day, or use the arrow keys.'}
        </p>
        <div className="heatmap-legend" aria-hidden="true">
          <span>Down</span>
          {[1, 0.6, 0.3].map((level) => (
            <svg key={`d${level}`} width="16" height="18" viewBox="-9 -10 18 20">
              <path d={HEX} className="heat-down" style={{ fillOpacity: level }} />
            </svg>
          ))}
          <svg width="16" height="18" viewBox="-9 -10 18 20">
            <path d={HEX} className="heat-none" />
          </svg>
          {[0.3, 0.6, 1].map((level) => (
            <svg key={`u${level}`} width="16" height="18" viewBox="-9 -10 18 20">
              <path d={HEX} className="heat-up" style={{ fillOpacity: level }} />
            </svg>
          ))}
          <span>Up</span>
          <span className="heatmap-cap">
            Full colour from {cap} points. Empty outline: no point that day.
          </span>
        </div>
      </div>
    </Panel>
  );
}
