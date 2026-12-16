import { CountUp } from './CountUp.tsx';
import { RankBadge } from './RankBadge.tsx';
import { Panel } from './theme/Panel.tsx';
import { PARTIAL_NOTE, type Tile } from './tilesLogic.ts';

/** Keeps `Division IV` and `Season 24` from splitting across lines. */
function keepTogether(text: string): string {
  return text.replace(/(Division|Season) (?=\S)/g, '$1\u00a0');
}

export function Tiles({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <div className="tiles">
      {tiles.map((tile) => (
        <Panel
          key={tile.id}
          interactive
          className={`tile tile-${tile.tone}`}
          aria-label={tile.label}
        >
          <h3 className="tile-label" aria-hidden="true">
            {tile.label}
            {tile.tone === 'neutral' ? null : (
              <span className="tile-arrow">{tile.tone === 'up' ? '▲' : '▼'}</span>
            )}
          </h3>
          <p className="tile-value">
            <CountUp text={tile.value} />
            {tile.partial ? (
              <span className="dagger" title={PARTIAL_NOTE}>
                {'†'}
                <span className="sr-only"> ({PARTIAL_NOTE})</span>
              </span>
            ) : null}
          </p>
          {tile.detail ? <p className="tile-detail">{keepTogether(tile.detail)}</p> : null}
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
