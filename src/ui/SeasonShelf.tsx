import { useRef } from 'react';
import { RankBadge } from './RankBadge.tsx';
import { seasonChanges, type SeasonRow } from './seasonsLogic.ts';
import { signed, toneOf } from './tilesLogic.ts';

/** Past seasons as a horizontal row of cards, newest first. */
export function SeasonShelf({ playlistName, rows }: { playlistName: string; rows: SeasonRow[] }) {
  const scroller = useRef<HTMLUListElement>(null);
  const changes = seasonChanges(rows);

  function scrollBy(direction: -1 | 1) {
    const element = scroller.current;
    if (!element) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({
      left: direction * element.clientWidth * 0.8,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }

  return (
    <div className="shelf">
      <button
        type="button"
        className="shelf-arrow shelf-arrow-back"
        aria-label="Scroll to newer seasons"
        onClick={() => scrollBy(-1)}
      >
        <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">
          <path d="M8 1 2 8l6 7" />
        </svg>
      </button>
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
      <button
        type="button"
        className="shelf-arrow shelf-arrow-forward"
        aria-label="Scroll to older seasons"
        onClick={() => scrollBy(1)}
      >
        <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">
          <path d="m2 1 6 7-6 7" />
        </svg>
      </button>
    </div>
  );
}
