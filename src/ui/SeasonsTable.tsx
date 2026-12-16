import { RankBadge } from './RankBadge.tsx';
import type { SeasonRow } from './seasonsLogic.ts';

/** The plain table of past seasons, for dense reading and screen readers. */
export function SeasonsTable({ playlistName, rows }: { playlistName: string; rows: SeasonRow[] }) {
  return (
    <table className="data-table">
      <caption className="sr-only">Past seasons, {playlistName}, newest first</caption>
      <thead>
        <tr>
          <th scope="col">Season</th>
          <th scope="col" className="num">
            Final rating
          </th>
          <th scope="col">Rank</th>
          <th scope="col" className="num">
            Matches
          </th>
          <th scope="col" className="num">
            Season peak
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.season}>
            <th scope="row">{row.label}</th>
            <td className="num">{row.rating}</td>
            <td>
              <span className="rank-cell">
                {row.tierId === null ? null : (
                  <RankBadge tierId={row.tierId} divisionId={row.divisionId} size="sm" decorative />
                )}
                {row.rank}
              </span>
            </td>
            <td className="num">{row.matches}</td>
            <td className="num">{row.peak}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
