import type { Ref } from 'react';
import { RankBadge } from './RankBadge.tsx';
import { seasonChanges, type SeasonRow } from './seasonsLogic.ts';
import { signed, toneOf } from './tilesLogic.ts';

type Props = {
  playlistName: string;
  rows: SeasonRow[];
  /** The scrolling row, for the arrows in the panel header. */
  scroller: Ref<HTMLUListElement>;
};

/** Past seasons as a horizontal row of cards, newest first. */
export function SeasonShelf({ playlistName, rows, scroller }: Props) {
  const changes = seasonChanges(rows);

  return (
    <ul
      ref={scroller}
      className="shelf-row"
      aria-label={`Past seasons, ${playlistName}, newest first`}
      // The row scrolls sideways, so it is a stop for the arrow keys.
      tabIndex={0}
    >
      {rows.map((row, i) => {
        const change = changes[i] ?? null;
        return (
          <li key={row.season} className="season-card">
            <h3>{row.label}</h3>
            <div className="season-main">
              {row.tierId === null ? null : (
                <RankBadge tierId={row.tierId} divisionId={row.divisionId} size="md" decorative />
              )}
              <div>
                <div className="season-rating">{row.rating}</div>
                {change === null ? null : (
                  <div className={`season-change tone-${toneOf(change)}`}>
                    {change > 0 ? '▲ ' : change < 0 ? '▼ ' : ''}
                    {signed(change)}
                    <span className="season-note"> vs last season</span>
                  </div>
                )}
              </div>
            </div>
            <div className="season-rank">{row.rank}</div>
            <dl className="season-facts">
              <div>
                <dt>Peak</dt>
                <dd>{row.peak}</dd>
              </div>
              <div>
                <dt>Matches</dt>
                <dd>{row.matches}</dd>
              </div>
            </dl>
          </li>
        );
      })}
    </ul>
  );
}
