import { useMemo, useState } from 'react';
import {
  allocation,
  allocationSeasons,
  type AllocationInput,
} from '../core/analytics/allocation.ts';
import { allocationBars, allocationLine } from './allocationLogic.ts';
import { seasonLabel } from '../core/tracker/constants.ts';
import { compareColor } from './compareData.ts';
import { Panel } from './theme/Panel.tsx';

type Props = {
  input: AllocationInput;
  /** The season of the latest snapshot, shown first and marked current. */
  current: number | null;
};

/**
 * "Where the time goes": for one season, each ranked playlist's share of the matches beside its
 * rating change over the season. Nothing when no season has ranked matches.
 */
export function AllocationPanel({ input, current }: Props) {
  const seasons = useMemo(() => allocationSeasons(input), [input]);
  const [picked, setPicked] = useState<number | null>(null);
  const fallback = current !== null && seasons.includes(current) ? current : seasons[0];
  const season = picked !== null && seasons.includes(picked) ? picked : fallback;
  const result = useMemo(
    () => (season === undefined ? null : allocation(input, season)),
    [input, season],
  );
  if (season === undefined || result === null) return null;

  const line = allocationLine(result);
  return (
    <Panel className="allocation-panel" aria-labelledby="allocation-title">
      <div className="panel-head">
        <h2 id="allocation-title">Where the time goes</h2>
        <span className="select-wrap">
          <select
            className="more"
            aria-label="Season"
            value={season}
            onChange={(event) => setPicked(Number(event.target.value))}
          >
            {seasons.map((s) => (
              <option key={s} value={s}>
                {seasonLabel(s)}
                {s === current ? ' (current)' : ''}
              </option>
            ))}
          </select>
        </span>
      </div>
      {line !== null ? (
        <p className="allocation-line">{line}</p>
      ) : (
        <table className="allocation">
          <caption className="sr-only">
            Ranked matches and rating change by playlist in {seasonLabel(season)}
          </caption>
          <thead>
            <tr>
              <th scope="col">Playlist</th>
              <th scope="col">Share of {result.total} matches</th>
              <th scope="col">Rating change</th>
            </tr>
          </thead>
          <tbody>
            {allocationBars(result).map((bar) => (
              <tr key={bar.playlistId}>
                <th scope="row">{bar.name}</th>
                <td>
                  <span className="allocation-track" aria-hidden="true">
                    <span
                      className="allocation-share"
                      style={{ width: `${bar.share}%`, background: compareColor(bar.playlistId) }}
                    />
                  </span>
                  <span className="allocation-text">{bar.shareText}</span>
                </td>
                <td>
                  <span className="allocation-track allocation-track-split" aria-hidden="true">
                    <span
                      className={`allocation-change tone-${bar.tone}`}
                      style={
                        bar.reach >= 0
                          ? { left: '50%', width: `${bar.reach / 2}%` }
                          : { right: '50%', width: `${-bar.reach / 2}%` }
                      }
                    />
                  </span>
                  <span className={`allocation-text tone-${bar.tone}`}>
                    {bar.changeText} <span className="allocation-rate">{bar.perMatchText}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
