import { useEffect, useId, useState, type ReactNode } from 'react';
import { GAUGE_SIZE, gaugePath, gaugePercent } from './gauge.ts';
import { prefersReducedMotion } from './useCountUp.ts';

type Props = {
  /** 0 to 1, or null when a tier floor is unknown: the ring is left out. */
  progress: number | null;
  /** The floors the ring is measured between, for the hover text and alternative. */
  floors: { from: number; to: number; estimated: boolean } | null;
  tier: string;
  /** The name of the next tier, for the label and the text alternative. */
  nextTier: string;
  /** Drawn in the middle of the ring (the rank badge). */
  children: ReactNode;
};

const PATH = gaugePath();

/** A 270 degree arc filling from blue to boost yellow, with the rank badge in the middle. */
export function BoostGauge({ progress, floors, tier, nextTier, children }: Props) {
  const id = useId();
  const target = progress ?? 0;
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? target : 0));

  // The arc grows from empty on load and eases to a new value when the playlist changes.
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  const percent = progress === null ? null : gaugePercent(progress);
  const spoken =
    percent === null || floors === null
      ? null
      : `${percent}% of the way to ${nextTier}${floors.estimated ? ', estimated from your own history' : ''}: ${tier} from ${floors.from}, ${nextTier} from ${floors.to}`;
  return (
    <div
      className="gauge"
      {...(spoken === null ? {} : { role: 'img', 'aria-label': spoken, title: spoken })}
    >
      {progress === null ? null : (
        <svg className="gauge-ring" viewBox={`0 0 ${GAUGE_SIZE} ${GAUGE_SIZE}`} aria-hidden="true">
          <defs>
            <linearGradient id={`${id}-boost`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#2f9bff" />
              <stop offset="0.6" stopColor="#5fd4e6" />
              <stop offset="1" stopColor="#ffd23f" />
            </linearGradient>
          </defs>
          <path
            d={PATH}
            pathLength="100"
            className="gauge-ticks"
            strokeDasharray="0.45 3.55"
            transform={`translate(${GAUGE_SIZE / 2} ${GAUGE_SIZE / 2}) scale(1.1) translate(${-GAUGE_SIZE / 2} ${-GAUGE_SIZE / 2})`}
          />
          <path d={PATH} pathLength="100" className="gauge-track" />
          <path
            d={PATH}
            pathLength="100"
            className="gauge-fill"
            stroke={`url(#${id}-boost)`}
            strokeDasharray={`${Math.max(shown * 100, 0.01)} 101`}
          />
        </svg>
      )}
      <div className="gauge-centre">{children}</div>
      {percent === null ? null : (
        <p className="gauge-label" aria-hidden="true">
          <span className="gauge-percent">{percent}%</span>
          <span className="gauge-next">to {nextTier}</span>
          {floors?.estimated === false ? null : <span className="gauge-estimate">estimated</span>}
        </p>
      )}
    </div>
  );
}
