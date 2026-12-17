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
  return (
    <Panel className="seasons-panel" aria-labelledby="seasons-title">
      <div className="panel-head">
        <h2 id="seasons-title">Seasons</h2>
        {rows.length === 0 ? null : (
          <Choice type="checkbox" checked={table} onChange={onTable}>
            Table
          </Choice>
        )}
      </div>
      {career ? <CareerArc playlistName={playlistName} arc={career} /> : null}
      {rows.length === 0 ? (
        <p>No past seasons for {playlistName} yet.</p>
      ) : table ? (
        <SeasonsTable playlistName={playlistName} rows={rows} />
      ) : (
        <SeasonShelf playlistName={playlistName} rows={rows} />
      )}
    </Panel>
  );
}
