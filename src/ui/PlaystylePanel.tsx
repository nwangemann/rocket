import { useMemo } from 'react';
import { type CleanInterval, playstyle } from '../core/analytics/playstyle.ts';
import { AXIS_LABELS, needsLine, playstyleRows, radarShape, sparks } from './playstyleLogic.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  clean: readonly CleanInterval[];
  /** The latest sync date: the recent window ends here. */
  asOf: string;
};

const SIZE = 260;
const SPARK_W = 190;
const SPARK_H = 40;
/** Room on each side for the labels of the side spokes. */
const PAD = 50;

const LIMIT =
  'Lifetime totals cover every mode, so the profile uses only days when one ranked playlist was played.';

/**
 * "Playstyle": per-match rates from the days when one ranked playlist alone was played, the
 * recent 30 days against the long run on a radar, and the rating change when each stat is high.
 */
export function PlaystylePanel({ clean, asOf }: Props) {
  const profile = useMemo(() => playstyle(clean, asOf), [clean, asOf]);
  const rows = useMemo(() => playstyleRows(profile), [profile]);
  const shape = useMemo(() => radarShape(profile.radar, SIZE), [profile]);
  const from = clean[0]?.date ?? asOf;
  const lines = useMemo(() => sparks(profile, from, asOf, SPARK_W, SPARK_H), [profile, from, asOf]);

  return (
    <Panel className="playstyle-panel" aria-labelledby="playstyle-title">
      <div className="panel-head">
        <h2 id="playstyle-title">Playstyle</h2>
      </div>
      {!profile.enough ? (
        <p className="playstyle-line">{needsLine(profile.intervals)}</p>
      ) : (
        <div className="playstyle-body">
          <figure className="playstyle-radar">
            <svg
              viewBox={`${-PAD} 0 ${SIZE + 2 * PAD} ${SIZE}`}
              role="img"
              aria-label={
                profile.compared
                  ? 'Radar of the last 30 days against the long run'
                  : 'Radar of the long run'
              }
            >
              <polygon className="radar-outer" points={shape.outer} />
              {shape.spokes.map((s) => (
                <line
                  key={s.axis}
                  className="radar-spoke"
                  x1={SIZE / 2}
                  y1={SIZE / 2}
                  x2={s.x}
                  y2={s.y}
                />
              ))}
              <polygon className="radar-ring" points={shape.ring} />
              {shape.recent ? <polygon className="radar-recent" points={shape.recent} /> : null}
              {shape.spokes.map((s) => (
                <text
                  key={s.axis}
                  className="radar-label"
                  x={s.labelX}
                  y={s.labelY}
                  textAnchor={
                    Math.abs(s.labelX - SIZE / 2) < 1
                      ? 'middle'
                      : s.labelX > SIZE / 2
                        ? 'start'
                        : 'end'
                  }
                  dominantBaseline="middle"
                >
                  {AXIS_LABELS[s.axis]}
                </text>
              ))}
            </svg>
            <figcaption className="playstyle-key">
              <span className="key-ring">Long run</span>
              {profile.compared ? (
                <span className="key-recent">Last 30 days</span>
              ) : (
                <span>Fewer than 5 days in the last 30: long run only</span>
              )}
            </figcaption>
          </figure>
          <table className="playstyle">
            <caption className="sr-only">
              Per-match rates over {profile.intervals} days, the last 30 days against the long run
            </caption>
            <thead>
              <tr>
                <th scope="col">Stat</th>
                <th scope="col">Long run</th>
                <th scope="col">Last 30 days</th>
                <th scope="col">Rating / match when high</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.axis}>
                  <th scope="row">{row.label}</th>
                  <td>{row.longRun}</td>
                  <td>
                    {row.recent} <span className="playstyle-ratio">{row.ratio}</span>
                  </td>
                  <td>
                    {row.split ? (
                      <span aria-label={row.split.label} title={row.split.label}>
                        {row.split.above} <span className="playstyle-vs">vs</span>{' '}
                        {row.split.atOrBelow}
                      </span>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="playstyle-trends">
            <h3>30-day rolling rate</h3>
            <ul>
              {lines.map((spark) => (
                <li key={spark.axis}>
                  <span className="spark-label">
                    {spark.label} <span className="spark-last">{spark.last}</span>
                  </span>
                  <svg
                    viewBox={`0 0 ${SPARK_W} ${SPARK_H}`}
                    preserveAspectRatio="none"
                    role="img"
                    aria-label={spark.description}
                  >
                    <line
                      className="spark-guide"
                      x1={0}
                      x2={SPARK_W}
                      y1={spark.guideY}
                      y2={spark.guideY}
                    />
                    {spark.line ? <polyline className="spark-line" points={spark.line} /> : null}
                  </svg>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
      <p className="playstyle-limit">{LIMIT}</p>
    </Panel>
  );
}
