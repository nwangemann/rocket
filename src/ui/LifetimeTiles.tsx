import { Panel } from './theme/Panel.tsx';
import type { LifetimeTile } from './seasonsLogic.ts';

export function LifetimeTiles({ tiles }: { tiles: readonly LifetimeTile[] }) {
  return (
    <section aria-labelledby="lifetime-title">
      <h2 id="lifetime-title">Lifetime</h2>
      {tiles.some((tile) => tile.trend) ? (
        <p className="lifetime-note">
          Per counted match over the last 30 days; arrows compare with the 30 days before.
        </p>
      ) : null}
      <div className="tiles tiles-lifetime">
        {tiles.map((tile) => (
          <Panel
            key={tile.id}
            as="div"
            interactive
            className="tile"
            role="group"
            aria-label={tile.label}
          >
            <p className="tile-label" aria-hidden="true">
              {tile.label}
            </p>
            <p className="tile-value">{tile.value}</p>
            {tile.trend ? (
              <p className={`tile-rate tone-${tile.trend.direction ?? 'neutral'}`}>
                <span aria-hidden="true">
                  {tile.trend.direction === 'up'
                    ? '▲ '
                    : tile.trend.direction === 'down'
                      ? '▼ '
                      : ''}
                  {tile.trend.rate} / match
                </span>
                <span className="sr-only">{tile.trend.spoken}</span>
              </p>
            ) : null}
          </Panel>
        ))}
      </div>
    </section>
  );
}
