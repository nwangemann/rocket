import { useMemo } from 'react';
import { bossFights } from '../core/analytics/bossFights.ts';
import type { DailyPoint } from '../core/analytics/types.ts';
import { bossCount, bossItems, type BossItem } from './bossLogic.ts';
import { RankBadge } from './RankBadge.tsx';
import { Panel } from './theme/Panel.tsx';

type Props = {
  playlistName: string;
  points: readonly DailyPoint[];
  /** Move the chart to a day. */
  onGo: (date: string) => void;
};

function Boss({ item }: { item: BossItem }) {
  return (
    <>
      <span className="boss-badge">
        <RankBadge tierId={item.tierId} divisionId={null} size="sm" decorative />
      </span>
      <span className="mark-title">{item.title}</span>
      <span className="mark-status">
        <span className="sr-only">{item.beaten ? 'Beaten: ' : 'Not beaten: '}</span>
        {item.status}
      </span>
      <span className="mark-how">{item.attempts}</span>
    </>
  );
}

/**
 * Boss fights, an optional panel: every tier above the one the history starts in, with the day
 * it fell and the failed attempts before. A boss with a day is a button that moves the chart.
 */
export function BossPanel({ playlistName, points, onGo }: Props) {
  const items = useMemo(() => bossItems(bossFights(points)), [points]);
  if (items.length === 0) return null;
  return (
    <Panel className="boss-panel" aria-labelledby="boss-title">
      <div className="panel-head">
        <h2 id="boss-title">Boss fights</h2>
        <p className="achievements-count">{bossCount(items)}</p>
      </div>
      <p className="records-note">
        Each tier in {playlistName} is a boss. A failed attempt is a visit to Division IV of the
        tier below that ended in dropping back. Choose a dated one to move the chart there.
      </p>
      <ul className="marks">
        {items.map((item) => {
          const classes = `mark ${item.beaten ? 'mark-earned' : 'mark-locked'}`;
          const date = item.date;
          return (
            <li key={item.tierId}>
              {date ? (
                <button type="button" className={classes} onClick={() => onGo(date)}>
                  <Boss item={item} />
                </button>
              ) : (
                <div className={classes}>
                  <Boss item={item} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
