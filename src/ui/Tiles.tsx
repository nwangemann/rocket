import { RankBadge } from './RankBadge.tsx';
import { Panel } from './theme/Panel.tsx';
import { PARTIAL_NOTE, type Tile } from './tilesLogic.ts';

export function Tiles({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <div className="tiles">
      {tiles.map((tile) => (
        <Panel
          key={tile.id}
          interactive
          className={`tile tile-${tile.tone}${tile.id === 'current' ? ' tile-wide' : ''}`}
          aria-label={tile.label}
        >
          <h3 className="tile-label" aria-hidden="true">
            {tile.label}
          </h3>
          <p className="tile-value">
            {tile.value}
            {tile.partial ? (
              <span className="dagger" title={PARTIAL_NOTE}>
                {'†'}
                <span className="sr-only"> ({PARTIAL_NOTE})</span>
              </span>
            ) : null}
          </p>
          {tile.detail ? <p className="tile-detail">{tile.detail}</p> : null}
          {tile.badge ? (
            <div className="tile-badge">
              <RankBadge
                tierId={tile.badge.tierId}
                divisionId={tile.badge.divisionId}
                size="md"
                decorative
              />
            </div>
          ) : null}
        </Panel>
      ))}
    </div>
  );
}
