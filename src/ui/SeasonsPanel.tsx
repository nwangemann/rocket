import { useRef } from 'react';
import { CareerArc } from './CareerArc.tsx';
import type { CareerArc as Arc } from './careerLogic.ts';
import { SeasonShelf } from './SeasonShelf.tsx';
import { SeasonsTable } from './SeasonsTable.tsx';
import type { SeasonRow } from './seasonsLogic.ts';
import { Choice } from './theme/Choice.tsx';
import { Panel } from './theme/Panel.tsx';

/**
 * The seasons of the selected playlist: the career arc, then cards in a shelf or the plain table
 * on request.
 */
type Props = {
  playlistName: string;
  rows: SeasonRow[];
  /** Null with too few rated seasons to draw. */
  career: Arc | null;
  /** Whether the plain table is shown; kept above so it survives a change of playlist. */
  table: boolean;
  onTable: (table: boolean) => void;
};

export function SeasonsPanel({ playlistName, rows, career, table, onTable }: Props) {
  const shelf = useRef<HTMLUListElement>(null);

  function scrollShelf(direction: -1 | 1) {
    const element = shelf.current;
    if (!element) return;
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollBy({
      left: direction * element.clientWidth * 0.8,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }

  return (
    <Panel className="seasons-panel" aria-labelledby="seasons-title">
      <div className="panel-head">
        <h2 id="seasons-title">Seasons</h2>
        {rows.length === 0 ? null : (
          <div className="panel-head-end">
            {table ? null : (
              <>
                <ShelfArrow direction="newer" onClick={() => scrollShelf(-1)} />
                <ShelfArrow direction="older" onClick={() => scrollShelf(1)} />
              </>
            )}
            <Choice type="checkbox" checked={table} onChange={onTable}>
              Table
            </Choice>
          </div>
        )}
      </div>
      {career ? <CareerArc playlistName={playlistName} arc={career} /> : null}
      {rows.length === 0 ? (
        <p>No past seasons for {playlistName} yet.</p>
      ) : table ? (
        <SeasonsTable playlistName={playlistName} rows={rows} />
      ) : (
        <SeasonShelf playlistName={playlistName} rows={rows} scroller={shelf} />
      )}
    </Panel>
  );
}

function ShelfArrow({ direction, onClick }: { direction: 'newer' | 'older'; onClick: () => void }) {
  return (
    <button
      type="button"
      className="shelf-arrow"
      aria-label={`Scroll to ${direction} seasons`}
      onClick={onClick}
    >
      <svg viewBox="0 0 10 16" width="10" height="16" aria-hidden="true" focusable="false">
        <path d={direction === 'newer' ? 'M8 1 2 8l6 7' : 'm2 1 6 7-6 7'} />
      </svg>
    </button>
  );
}
