import { getSyncs } from '../api.ts';
import { syncRows } from './syncLogic.ts';
import { useLoad } from './useLoad.ts';

/** The newest syncs and what each brought. `syncKey` changes when one lands. */
export function SyncHistory({ syncKey }: { syncKey: string }) {
  const syncs = useLoad(syncKey, getSyncs);
  return (
    <section aria-labelledby="sync-history">
      <h3 id="sync-history">Past syncs</h3>
      {syncs.state === 'error' ? <p role="alert">{syncs.message}</p> : null}
      {syncs.state === 'ready' && syncs.data.length === 0 ? <p>None yet.</p> : null}
      {syncs.state === 'ready' && syncs.data.length > 0 ? (
        <div className="sync-list" role="region" aria-labelledby="sync-history" tabIndex={0}>
          <table className="data-table">
            <caption className="sr-only">Past syncs, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Collected</th>
                <th scope="col">From</th>
                <th scope="col">Since the one before</th>
                <th scope="col" className="num">
                  Playlists
                </th>
                <th scope="col" className="num">
                  History points
                </th>
                <th scope="col" className="num">
                  Past seasons
                </th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {syncRows(syncs.data).map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.received}</th>
                  <td>{row.via}</td>
                  <td className={row.gapMarked ? 'marked' : undefined}>
                    {row.gapMarked ? <span aria-hidden="true">▲ </span> : null}
                    {row.gap}
                  </td>
                  <td className="num">{row.playlists}</td>
                  <td className="num">{row.history}</td>
                  <td className="num">{row.seasons}</td>
                  <td className={row.warned ? 'marked' : undefined}>{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
