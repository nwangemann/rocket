import { useMemo } from 'react';
import type { Population } from '../core/analytics/population.ts';
import { tierColor } from './chartTheme.ts';
import { belowLine, curveLabel, curveShape, sourceLine, trackerLine } from './populationLogic.ts';
import { Panel } from './theme/Panel.tsx';

const WIDTH = 720;
const HEIGHT = 160;
/** Room under the curve for the family names. */
const AXIS = 24;
/** Room above the curve for the marker. */
const TOP = 10;

/**
 * "Where you stand": the latest population of the selected playlist by tier and division, the
 * player's place in it, their places at earlier syncs, and the share of players below them.
 */
export function PopulationPanel({ population }: { population: Population }) {
  const shape = useMemo(() => curveShape(population, WIDTH, HEIGHT), [population]);
  const below = belowLine(population);
  const tracker = trackerLine(population.percentile);

  return (
    <Panel className="population-panel" aria-labelledby="population-title">
      <div className="panel-head">
        <h2 id="population-title">Where you stand</h2>
      </div>
      {below || tracker ? (
        <p className="population-share">
          {below ? <strong>{below}</strong> : null}
          {tracker ? <span className="population-tracker">{tracker}</span> : null}
        </p>
      ) : null}
      <figure className="population-curve">
        <svg
          viewBox={`0 ${-TOP} ${WIDTH} ${HEIGHT + TOP + AXIS}`}
          role="img"
          aria-label={curveLabel(population)}
        >
          {shape.bands.map((band) => (
            <polygon
              key={band.tierId}
              className="population-band"
              points={band.points}
              style={{ fill: tierColor(band.tierId) }}
            />
          ))}
          <polyline className="population-line" points={shape.line} />
          {shape.trail.map((dot) => (
            <circle
              key={dot.label}
              className="population-trail"
              cx={dot.x}
              cy={dot.y}
              r={3}
              opacity={dot.opacity}
            >
              <title>{dot.label}</title>
            </circle>
          ))}
          {shape.marker ? (
            <g className="population-marker">
              <line x1={shape.marker.x} x2={shape.marker.x} y1={shape.marker.y} y2={HEIGHT} />
              <circle cx={shape.marker.x} cy={shape.marker.y} r={5} />
            </g>
          ) : null}
          {shape.ticks.map((tick) => (
            <text
              key={tick.family}
              className="population-tick"
              x={tick.x}
              y={HEIGHT + AXIS - 6}
              textAnchor="middle"
            >
              {tick.label}
            </text>
          ))}
        </svg>
        <figcaption className="population-source">{sourceLine(population)}</figcaption>
      </figure>
    </Panel>
  );
}
