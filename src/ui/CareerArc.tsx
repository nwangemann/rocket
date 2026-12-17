import { CAREER, type CareerArc as Arc, type XY } from './careerLogic.ts';

const path = (line: readonly XY[]) => line.map(({ x, y }) => `${x},${y}`).join(' ');

/** Every season of one playlist at a glance; the table under it is the dense view. */
export function CareerArc({ playlistName, arc }: { playlistName: string; arc: Arc }) {
  const soFar = arc.points.find((p) => p.soFar);
  return (
    <svg
      className="career"
      viewBox={`0 0 ${CAREER.width} ${CAREER.height}`}
      role="img"
      aria-label={`Career, ${playlistName}: ${arc.description}`}
    >
      <g className="career-scale">
        <text x={CAREER.left - 8} y={CAREER.top + 4}>
          {arc.scale.high}
        </text>
        <text x={CAREER.left - 8} y={CAREER.lineBottom + 4}>
          {arc.scale.low}
        </text>
        <text x={CAREER.left - 8} y={CAREER.barBase}>
          Matches
        </text>
      </g>
      {arc.points.map((p) => (
        <g key={p.season} className={`career-season career-${p.family}`}>
          <title>{p.title}</title>
          <rect
            className={p.soFar ? 'career-bar career-bar-so-far' : 'career-bar'}
            x={p.x - arc.barWidth / 2}
            y={CAREER.barBase - p.bar}
            width={arc.barWidth}
            height={p.bar}
          />
          {p.tick === null ? null : (
            <text className="career-tick" x={p.x} y={CAREER.tickY}>
              {p.tick}
            </text>
          )}
        </g>
      ))}
      {arc.peakLines.map((line) => (
        <polyline key={line[0]?.x} className="career-peak" points={path(line)} />
      ))}
      {arc.lines.map((line) => (
        <polyline key={line[0]?.x} className="career-line" points={path(line)} />
      ))}
      {arc.points.map((p) =>
        p.y === null ? null : (
          <circle
            key={p.season}
            className={`career-dot career-${p.family}`}
            cx={p.x}
            cy={p.y}
            r={p.soFar ? 6 : 4.5}
          >
            <title>{p.title}</title>
          </circle>
        ),
      )}
      {soFar && soFar.y !== null ? (
        <text className="career-so-far" x={soFar.x} y={CAREER.lineBottom + 4}>
          so far
        </text>
      ) : null}
    </svg>
  );
}
