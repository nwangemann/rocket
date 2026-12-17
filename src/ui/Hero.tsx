import type { CSSProperties } from 'react';
import { tierName } from '../core/tracker/constants.ts';
import { BoostGauge } from './BoostGauge.tsx';
import { CountUp } from './CountUp.tsx';
import { RankBadge } from './RankBadge.tsx';
import { badgeShape } from './rankBadge.ts';
import { Panel } from './theme/Panel.tsx';
import type { Tile } from './tilesLogic.ts';

/** The first tile as a hero: the rating at display size, its rank, a badge and the boost gauge. */
export function Hero({ tile }: { tile: Tile }) {
  const badge = tile.badge;
  const family = badge ? badgeShape(badge.tierId, badge.divisionId).family : 'unranked';
  const [tierPart, divisionPart] = (tile.detail ?? '').split(', ');
  return (
    <Panel className="hero" aria-label={tile.label}>
      <div className="hero-body">
        <div className="hero-text">
          <h3 className="tile-label" aria-hidden="true">
            {tile.label}
          </h3>
          <p className="hero-rating">
            <CountUp text={tile.value} />
          </p>
          {tile.detail ? (
            <p
              className="hero-rank"
              style={{ '--family': `var(--tier-${family})` } as CSSProperties}
            >
              <span className="hero-tier">{tierPart}</span>
              {divisionPart ? <span className="hero-division">{divisionPart}</span> : null}
            </p>
          ) : null}
          {tile.top || tile.streak || tile.form ? (
            <p className="hero-marks">
              {tile.top ? <span className="hero-top">{tile.top}</span> : null}
              {tile.streak ? (
                <span className={`streak tone-${tile.streak.tone}`}>
                  <span aria-hidden="true">{tile.streak.text}</span>
                  <span className="sr-only">{tile.streak.spoken}</span>
                </span>
              ) : null}
              {tile.form ? (
                <span className="form" role="img" aria-label={tile.form.spoken}>
                  {tile.form.results.map((result, i) => (
                    // The pips never reorder: a result's place in the run is its identity.
                    // oxlint-disable-next-line react/no-array-index-key
                    <span key={i} className={`form-pip form-${result}`}>
                      {result === 'win' ? 'W' : 'L'}
                    </span>
                  ))}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
        {badge ? (
          <BoostGauge
            progress={tile.progress ?? null}
            floors={tile.floors ?? null}
            tier={tierName(badge.tierId)}
            nextTier={tierName(badge.tierId + 1)}
          >
            <RankBadge tierId={badge.tierId} divisionId={badge.divisionId} size="lg" decorative />
          </BoostGauge>
        ) : null}
      </div>
      {tile.headline?.length ? <p className="hero-headline">{tile.headline.join(' ')}</p> : null}
    </Panel>
  );
}
