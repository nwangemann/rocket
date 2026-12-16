import type { LifetimeTile } from './seasonsLogic.ts';

export function LifetimeTiles({ tiles }: { tiles: readonly LifetimeTile[] }) {
  return (
    <section aria-labelledby="lifetime-title">
      <h2 id="lifetime-title">Lifetime</h2>
      <div className="tiles">
        {tiles.map((tile) => (
          <div key={tile.id} className="tile" role="group" aria-label={tile.label}>
            <p className="tile-label" aria-hidden="true">
              {tile.label}
            </p>
            <p className="tile-value">{tile.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
